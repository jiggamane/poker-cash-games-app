-- =============================================================================
-- 0036 — an invite code is four characters
-- =============================================================================
--
-- Owner, 13 December: "change the inv code format to 4 symbols". A seat's
-- invite was ten characters from 0007's alphabet of thirty — no I, L, O, U, 0
-- or 1 — and is now four from the same thirty: 810,000 codes.
--
-- WHAT THAT COSTS, written down because it is the whole trade. Ten characters
-- could not be guessed; four can be, given time. Every refusal is already padded
-- to 150 ms (`pad_refusal`, 0009) and says nothing about why, and a group has a
-- handful of unclaimed codes at once, each dying in thirty days. What is not
-- here is a cap on attempts per account — the next thing to add if a group ever
-- has many codes out.
--
-- ONLY THE SEAT'S INVITE. `new_invite_code()` also makes 0016's night codes and
-- 0022's promo codes; those stay ten. A code already issued keeps working at
-- whatever length it was made: `redeem_player_invite` matches what is stored.
--
-- A code is unique across every invite ever made (`player_invite_code_key`), so
-- at four characters a fresh one can collide with an old one: it is drawn again.
-- =============================================================================

create or replace function public.new_seat_code()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTVWXYZ';
  bytes    bytea;
  out      text;
  i        int;
  tries    int := 0;
begin
  loop
    bytes := gen_random_bytes(4);
    out := '';
    for i in 0..3 loop
      out := out || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from player_invite where code = out);
    tries := tries + 1;
    if tries > 50 then
      raise exception 'No free invite code — try again.';
    end if;
  end loop;
  return out;
end;
$$;

revoke all on function public.new_seat_code() from public, anon, authenticated;

create or replace function public.create_player_invite(target_player_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  target_book uuid;
  already     uuid;
  code        text;
begin
  select p.book_id into target_book from player p where p.id = target_player_id;
  if target_book is null then
    raise exception 'No such player.';
  end if;

  if not is_book_host(target_book) then
    raise exception 'Only the host can invite somebody to their book.';
  end if;

  select p.claimed_by_user_id into already from player p where p.id = target_player_id;
  if already is not null then
    raise exception 'That player has already been claimed.';
  end if;

  update player_invite
     set revoked_at = now()
   where player_id = target_player_id
     and claimed_at is null
     and revoked_at is null;

  -- Drawn until free, and drawn again if another invite took it in between.
  loop
    code := new_seat_code();
    begin
      insert into player_invite (book_id, player_id, code, created_by)
      values (target_book, target_player_id, code, auth.uid());
      exit;
    exception
      when unique_violation then
        null;
    end;
  end loop;

  return code;
end;
$$;
