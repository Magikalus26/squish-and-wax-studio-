# Squish & Wax Studio

Jeu web 3D tactile **ASMR** mobile-first réalisé avec **Three.js** et la **Web Audio API**, centré sur la relaxation, la physique de déformation en temps réel et une direction artistique kawaii / pastel.

## Fonctionnalités

- **Mode Squishy (Mémoire de forme)** : *Nuage Kawaii*, *Patte de Chat* et *Fraise Dodue* avec matériaux silicone translucides, yeux brillants ancrés à la surface et retour lent à mémoire de forme.
- **Mode Beurre & Cire (Déformation plastique & outils)** : *Motte de Beurre*, *Beurre Demi-Sel*, *Galets de Cire* (lavande, bleu ciel) et *Cire Marbrée caramel* avec conservation de volume simulée.
- **Outils 3D interactifs** :
  - **Doigt** : pression gaussienne douce (élastique ou plastique).
  - **Sceau / Presse** : tampon en laiton qui aplatit la cire en galette avec relief net (*Étoile* ou *Cœur*).
  - **Couteau / Spatule** : lame 3D qui creuse des sillons profonds et détache de petits copeaux tombant sur la planche à découper.
- **Audio ASMR 100 % procédural** : synthèse temps réel sans fichiers externes (air de mousse squishy, coupe feutrée du beurre, bruit sourd et micro-craquements de la cire), déverrouillée au premier toucher sur iOS Safari.
- **Optimisé mobile 60 FPS** : maillages soudés entre ~3072 et 3888 triangles, zéro allocation mémoire par frame et verrouillage tactile (`touch-action: none`).

## Structure du projet

- `index.html` — Structure HTML5 mobile-first & import map Three.js.
- `style.css` — Interface minimaliste pastel avec gestion des `safe-area-inset` iOS.
- `src/main.js` — Boucle principale, raycasting tactile, états et animations.
- `src/scene.js` — Planche à découper en bois clair procédurale, lumières pastel (`PCFSoftShadowMap`), rim light et caméra orbitale verrouillable.
- `src/objects.js` — Génération procédurale des objets kawaii, matériaux `MeshPhysicalMaterial` et outils 3D.
- `src/deform.js` — Moteur CPU de déformation élastique/plastique, gravure de sceau par SDF et physique des copeaux.
- `src/audio.js` — Synthétiseur ASMR Web Audio API.

## Lancer localement

Servez simplement le dossier via n'importe quel serveur HTTP statique (aucune étape de build nécessaire) :

```bash
python3 -m http.server 8080
```

Puis ouvrez `http://localhost:8080` dans votre navigateur.