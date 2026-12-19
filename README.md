# VEILLE — Pavillon 04 (1987)

**Par PXR GAME** — Jeu d'horreur psychologique 3D à la première personne conçu nativement pour la **manette PlayStation 5 DualSense** (USB-C & Bluetooth avec vibrations haptiques), également jouable au clavier/souris.

## Jouer ou Installer (Windows `.exe`)
- **Version Web (Firebase Hosting)** : https://veille-pxr.web.app
- **Version PC Windows (`.exe`)** : Téléchargez l'installateur `VEILLE-PXR-1.0.0-x64-nsis.exe` ou la version portable directe `VEILLE-PXR-1.0.0-x64-portable.exe` dans l'onglet **[Releases](https://github.com/luciencard/veille-horror/releases)** de ce dépôt GitHub.

## Commandes Manette PS5 DualSense
- **Stick L / Stick R** : Déplacement progressif (discret en inclinant doucement) / Caméra
- **L3** : Courir *(attire Le Veilleur par le bruit)*
- **◯** : S'accroupir / Retour
- **✕** : Interagir / Ouvrir / Ramasser / Se cacher dans une armoire / Déverrouiller la sortie
- **△** : Allumer ou éteindre la lampe torche
- **□** : Recharger la dynamo (silencieux)
- **L2 (maintenir)** : Retenir sa respiration *(vital quand Le Veilleur passe devant ton armoire)*
- **L1 / R1** : Se pencher à gauche / droite
- **R2** : Zoom concentré
- **D-Pad Bas** : Demi-tour rapide 180°
- **Pavé tactile** : Carnet & documents trouvés
- **Options** : Menu Pause

## Développement local
```bash
npm install
npm run gen:audio
npm run dev
```

Pour compiler les exécutables Windows (`.exe`) :
```bash
npm run build:exe
```
