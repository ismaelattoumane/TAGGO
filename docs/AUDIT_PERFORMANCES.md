# Performances (build local, aucun score Lighthouse mesuré)

| Fichier | Avant (ko / gzip) | Après |
|---|---|---|
| index.js | 553,97 / 167,76 | 543,12 / 166,34 |
| ExperienceCanvas.js (différé) | 967,74 / 257,70 | 962,40 / 255,07 |
| CSS | 74,62 / 13,96 | 74,62 / 13,96 |

Ressources : `taggo-shirt.glb` 692 ko, `qr-code.png` 180 ko.
`ExperienceCanvas` est déjà chargé à la demande (`lazy`). Pistes (P2) : charger à la demande le tableau de bord et les pages légales (tout est dans `index.js`), compresser `qr-code.png`, compresser le GLB. LCP, CLS, INP, TTFB : non mesurés.

## Vercel Speed Insights
Non installé (`@vercel/speed-insights` absent) et non ajouté : nouvelle collecte à décider. Seul `@vercel/analytics` (Web Analytics, différent) est présent. Si activé : installer le paquet, monter `<SpeedInsights beforeSend={…}>` une seule fois dans `App.tsx` avec le même filtre, documenter dans la politique de confidentialité, activer dans Vercel → projet → Speed Insights, puis lire les métriques de Production dans cet onglet.
