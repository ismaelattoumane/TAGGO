-- Suivi du traitement d'une rétractation depuis l'administration.
alter table public.withdrawal_requests add column if not exists handled_at timestamptz;
