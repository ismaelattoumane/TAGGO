# SEO

Indexables : `/`, `/shop`, `/shop/tshirt-taggo`, `/about`, `/faq`, `/contact`, `/shipping`, `/legal/*`.
Non indexables : pages TAGGO `/t/<code>` (balise et en-tête `X-Robots-Tag`), connexion, inscription, mots de passe, tableau de bord, panier, commande, activation, 404, hors production.

Supprimés : `public/sitemap.xml` statique, images du gabarit (`hero.png`, `react.svg`, `vite.svg`), fichiers parasites à la racine, URL `taggo-omega.vercel.app` de repli. Brouillon « Hoodie » retiré du sitemap.

Restant : métadonnées posées côté client (les robots de partage voient celles de l'accueil) ; `index.html` porte le canonique de l'accueil pour toutes les routes avant JavaScript ; les URL inconnues répondent 200 (SPA) ; la fiche Hoodie reste visible dans la boutique (à décider) ; image de partage dédiée 1200×630 à créer ; adresse de support Protonmail publiée dans le JSON-LD (préférer une adresse @taggo.space). Aucun faux avis ni faux compteur repéré par recherche textuelle dans les contenus et l'accueil.
