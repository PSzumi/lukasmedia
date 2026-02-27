-- =============================================
-- Fix: Polish diacritics in default contract template
-- =============================================

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'UMOWA O SWIADCZENIE USLUG', 'UMOWA O ŚWIADCZENIE USŁUG')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'zobowiazuje sie', 'zobowiązuje się')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'obowiazuje', 'obowiązuje')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'Zleceniobiorcy wynagrodzenie w wysokosci', 'Zleceniobiorcy wynagrodzenie w wysokości')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'nastepujacej uslugi', 'następującej usługi')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'wymagaja formy pisemnej pod rygorem niewaznosci', 'wymagają formy pisemnej pod rygorem nieważności')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'nieuregulowanych niniejsza umowa stosuje sie przepisy', 'nieuregulowanych niniejszą umową stosuje się przepisy')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'sporzadzono w dwoch jednobrzmiacych egzemplarzach, po jednym dla kazdej ze stron', 'sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'Umowe ', 'Umowę ')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'Platnosc nastapi', 'Płatność nastąpi')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'Postanowienia koncowe', 'Postanowienia końcowe')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'obowiazywania', 'obowiązywania')
WHERE name = 'Umowa standardowa';

UPDATE contract_templates
SET html_content = REPLACE(html_content, 'slownie', 'słownie')
WHERE name = 'Umowa standardowa';

-- NOTE: Ensure Supabase Storage bucket 'contracts' exists.
-- Create it via Dashboard > Storage > New bucket > name: "contracts", public: false
-- Or via SQL: INSERT INTO storage.buckets (id, name, public) VALUES ('contracts', 'contracts', false) ON CONFLICT DO NOTHING;
