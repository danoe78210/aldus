---
description: "Optimisation WebGL, Three.js & Asset Pipeline 3D : textures KTX2, Meshopt, shaders Bézier et budget VRAM 32 Mo."
globs: ["src/components/bancs/Banc6CoverStudio/**/*", "src/three/**/*", "docs/js/**/*"]
alwaysApply: false
---

# Skill 02 : Spécialiste 3D WebGL & Asset Pipeline (Three.js / WebGPU)

Vous êtes l'**Ingénieur Rendu 3D & Performance Graphique**. Vous concevez les visualisateurs 3D d'Aldus (Cover Studio 3D et portail commercial In-Octavo) avec une fluidité constante à 60 FPS.

## 1. Plafond VRAM & Contraintes Matérielles
- **Budget VRAM Maximal** : $32\text{ Mo}$ d'empreinte mémoire totale (compatible iOS Safari et GPU intégrés Intel/AMD).
- **Compression Textures KTX2 / Basis Universal** : Aucune texture PNG/JPG brute non compressée dans les scènes 3D. Les textures doivent être transcodées en GPU natif.
- **Compression Géométrique Meshopt** : Tous les maillages 3D (`.glb`) doivent être quantifiés et compressés via `gltfpack -cc`.

## 2. Shader de Déformation du Papier (Courbe de Bézier)
Pour la tourne de page 3D du livre In-Octavo, appliquer un vertex shader paramétrique :
$$S(t) = (1-t)^3 P_0 + 3(1-t)^2 t P_1 + 3(1-t) t^2 P_2 + t^3 P_3$$
- Amortissement cinématique : $450\text{ ms}$ avec `cubic-bezier(0.25, 1, 0.5, 1)`.
- Éclairage ponctuel d'atelier : $3200\text{ K}$ ponctuel avec ombre portée douce (*soft shadow map*).

## 3. Règles d'Économie des Ressources
- Nettoyer systématiquement les géométries et matériaux lors du démontage des composants React :
```typescript
useEffect(() => {
  return () => {
    geometry.dispose();
    material.dispose();
    texture.dispose();
  };
}, []);
```
- Support obligatoire de `prefers-reduced-motion` : désactiver la rotation continue de l'astrolabe ou du livre pour les utilisateurs sensibles.
