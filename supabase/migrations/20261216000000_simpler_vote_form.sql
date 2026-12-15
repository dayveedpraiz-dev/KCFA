-- =====================================================================
-- Simpler vote form (requested by the organisers after a live test)
--
--   * E-mail is no longer collected: voter_email becomes optional.
--   * The bank transaction reference becomes optional; when given it is
--     still checked and still blocks a second live submission.
--   * Votes are tracked with the KCFA- reference alone (track_vote).
--
-- Nothing else changes: votes are still added only when an administrator
-- approves, the amount is still computed from the database price, and the
-- bank account is still resolved server-side. Safe to run more than once.
-- =====================================================================

alter table public.vote_transactions alter column voter_email drop not null;
alter table public.vote_transactions alter column bank_reference drop not null;

create or replace function public.submit_vote_transaction(
  p_reference_code       text,
  p_contestant_id        uuid,
  p_vote_quantity        integer,
  p_expected_amount      bigint,
  p_voter_name           text,
  p_voter_email          text,
  p_voter_phone          text,
  p_sender_account_name  text,
  p_bank_reference       text,
  p_receipt_path         text,
  p_receipt_mime_type    text,
  p_receipt_size_bytes   integer,
  p_ip_hash              text,
  p_user_agent           text
)
returns table (id uuid, reference_code text, amount bigint, status text, submitted_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings   public.competition_settings%rowtype;
  v_account    public.payment_accounts%rowtype;
  v_contestant public.contestants%rowtype;
  v_amount     bigint;
  v_bank_ref   text := nullif(trim(p_bank_reference), '');
  v_norm_ref   text := nullif(upper(regexp_replace(coalesce(p_bank_reference, ''), '[^A-Za-z0-9]', '', 'g')), '');
  v_email      text := nullif(lower(trim(p_voter_email)), '');
  v_phone      text := nullif(trim(p_voter_phone), '');
  v_id         uuid;
  v_time       timestamptz;
begin
  select * into v_settings from public.competition_settings s where s.id = 1;

  if not public.voting_is_open() then
    raise exception 'VOTING_CLOSED';
  end if;

  if p_vote_quantity is null
     or p_vote_quantity < v_settings.min_votes
     or p_vote_quantity > v_settings.max_votes_per_transaction then
    raise exception 'INVALID_QUANTITY';
  end if;

  select * into v_contestant from public.contestants c where c.id = p_contestant_id and c.is_active;
  if not found then
    raise exception 'CONTESTANT_NOT_FOUND';
  end if;

  select pa.* into v_account
  from public.payment_accounts pa
  where pa.id = coalesce(
          v_contestant.payment_account_id,
          (select d.id from public.payment_accounts d where d.is_default limit 1)
        )
    and pa.is_active;
  if not found then
    raise exception 'NO_PAYMENT_ACCOUNT';
  end if;

  v_amount := p_vote_quantity::bigint * v_settings.vote_price;
  if p_expected_amount is not null and p_expected_amount <> v_amount then
    raise exception 'AMOUNT_MISMATCH';
  end if;

  -- The bank reference is optional, but when given it must be usable and unique.
  if v_bank_ref is not null then
    if coalesce(char_length(v_norm_ref), 0) < 4 then
      raise exception 'INVALID_BANK_REFERENCE';
    end if;
    if exists (
      select 1 from public.vote_transactions t
      where t.bank_reference_normalized = v_norm_ref and t.status in ('pending', 'approved')
    ) then
      raise exception 'DUPLICATE_BANK_REFERENCE';
    end if;
  end if;

  if exists (select 1 from public.vote_transactions t where t.reference_code = p_reference_code) then
    raise exception 'DUPLICATE_REFERENCE';
  end if;

  -- Light abuse throttling (per e-mail or phone when given, and per hashed IP; 10-minute window).
  if v_email is not null and (select count(*) from public.vote_transactions t
      where lower(t.voter_email) = v_email
        and t.submitted_at > now() - interval '10 minutes') >= 5 then
    raise exception 'RATE_LIMITED';
  end if;
  if v_phone is not null and (select count(*) from public.vote_transactions t
      where t.voter_phone = v_phone
        and t.submitted_at > now() - interval '10 minutes') >= 5 then
    raise exception 'RATE_LIMITED';
  end if;
  if p_ip_hash is not null and (select count(*) from public.vote_transactions t
      where t.ip_hash = p_ip_hash
        and t.submitted_at > now() - interval '10 minutes') >= 15 then
    raise exception 'RATE_LIMITED';
  end if;

  begin
    insert into public.vote_transactions (
      reference_code, bank_reference, contestant_id, voter_name, voter_email, voter_phone,
      sender_account_name, vote_quantity, unit_price, amount, payment_account_id,
      payment_bank_name, payment_account_number, payment_account_name,
      receipt_path, receipt_mime_type, receipt_size_bytes, ip_hash, user_agent
    ) values (
      p_reference_code, v_bank_ref, v_contestant.id, trim(p_voter_name), v_email,
      v_phone, nullif(trim(p_sender_account_name), ''),
      p_vote_quantity, v_settings.vote_price, v_amount, v_account.id,
      v_account.bank_name, v_account.account_number, v_account.account_name,
      p_receipt_path, p_receipt_mime_type, p_receipt_size_bytes, p_ip_hash, left(p_user_agent, 400)
    )
    returning vote_transactions.id, vote_transactions.submitted_at into v_id, v_time;
  exception when unique_violation then
    raise exception 'DUPLICATE_BANK_REFERENCE';
  end;

  return query select v_id, p_reference_code, v_amount, 'pending'::text, v_time;
end;
$$;

-- Public status lookup with the KCFA- reference alone. The reference is
-- random (8 letters/digits) and the result holds no personal details.
create or replace function public.track_vote(p_reference_code text)
returns table (
  reference_code text,
  status text,
  contestant_name text,
  vote_quantity integer,
  amount bigint,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  rejection_reason text
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.reference_code, t.status, c.name, t.vote_quantity, t.amount,
         t.submitted_at, t.reviewed_at,
         case when t.status = 'rejected' then t.review_note end
  from public.vote_transactions t
  join public.contestants c on c.id = t.contestant_id
  where t.reference_code = upper(trim(p_reference_code));
$$;

revoke execute on function public.track_vote(text) from public;
grant execute on function public.track_vote(text) to anon, authenticated;
