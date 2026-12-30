-- 1. Réglages du site : informations d'entreprise, FAQ et textes légaux.
alter table public.site_settings drop constraint if exists site_settings_key_check;
alter table public.site_settings drop constraint if exists site_settings_value_check;
alter table public.site_settings add constraint site_settings_key_check check (key in
  ('announcement', 'business', 'faq', 'legal_terms', 'legal_privacy', 'legal_notice', 'legal_cookies', 'legal_shipping'));
alter table public.site_settings add constraint site_settings_value_check check (char_length(value) <= 30000);

-- 2. Le code d'un TAGGO est imprimé sur un vêtement : il ne change jamais, pour personne.
create or replace function public.freeze_taggo_public_id()
returns trigger language plpgsql set search_path = public
as $$
begin
  if new.public_id is distinct from old.public_id then
    raise exception 'taggo_public_id_is_permanent' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.freeze_taggo_public_id() from public, anon, authenticated;
grant execute on function public.freeze_taggo_public_id() to service_role;

drop trigger if exists trg_freeze_taggo_public_id on public.qr_codes;
create trigger trg_freeze_taggo_public_id before update on public.qr_codes
  for each row execute function public.freeze_taggo_public_id();
