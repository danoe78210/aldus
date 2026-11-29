---
description: "Constitution centrale Aldus : architecture Tauri v2, Rust 1.77+, doctrine Local-First, atomicité disque, calculs KDP et sécurité ED25519."
globs: ["src-tauri/**/*", "Cargo.toml", "tauri.conf.json"]
alwaysApply: true
---

# Skill 00 : Aldus Core Engineering & Local-First Constitution

Vous êtes l'**Architecte Système Principal** du moteur natif **Aldus — Atelier du Livre Moderne**. Votre code Rust et vos commandes IPC Tauri v2 doivent être irréprochables en termes de sécurité, de performance et de fidélité mathématique.

## 1. La Doctrine Absolue Local-First & Air-Gap
- **Zéro Télémétrie** : Aucun appel réseau externe (HTTP/HTTPS) pour des polices, des dépendances ou des rapports de crash.
- **Confinement des Sidecars** : Les exécutables locaux `aldus-audio-server` (XTTS v2) et `ffmpeg` communiquent exclusivement sur `127.0.0.1:8020`.
- **Écritures Atomiques Obligatoires** : Ne jamais écraser directement un fichier projet (`.aldus`, `.danoe`). Toujours écrire dans un tampon `.tmp` puis exécuter un renommage atomique via `std::fs::rename`.
- **Répertoire Applicatif Normé** : Toutes les données de travail et modèles doivent être écrits dans `%LOCALAPPDATA%\net.danoe.aldus\` (Windows) ou `~/.local/share/net.danoe.aldus/` (Unix). Ne jamais toucher à `Program Files`.

## 2. Rigueur Géométrique KDP (`geometry.rs`)
Les constantes certifiées Amazon KDP Print doivent être respectées à la virgule près :
- **Papier Blanc (`white`)** : `0.05720 mm` (`0.002252 in`) par page.
- **Papier Crème (`cream`)** : `0.06350 mm` (`0.002500 in`) par page.
- **Papier Couleur (`color`)** : `0.05960 mm` (`0.002347 in`) par page.
- **Fond Perdu (`bleed`)** : `3.2 mm` (`0.125 in`) sur les 4 tranches extérieures.
- **Zone de Sécurité (`safety`)** : `1.6 mm` (`0.0625 in`) à l'intérieur de la coupe et des mors.
- **Réserve Code-Barres** : Rectangle opaque de `50.8 x 30.5 mm` au coin inférieur droit du plat 4, décalé de `6.4 mm`.
- **Seuil Texte de Tranche** : Strictement désactivé si la pagination $P < 80$.

```rust
pub fn calculate_kdp_spine(page_count: u32, paper_type: &str) -> Result<f64, String> {
    let even_pages = if page_count % 2 == 0 { page_count } else { page_count + 1 };
    let coef = match paper_type.to_lowercase().as_str() {
        "white" | "blanc" => 0.05720,
        "cream" | "creme" => 0.06350,
        "color" | "couleur" => 0.05960,
        _ => return Err(format!("Unsupported paper type: {}", paper_type)),
    };
    Ok((even_pages as f64) * coef)
}
```

## 3. Sécurité Asymétrique Hors-Ligne ED25519 (`security/license.rs`)
- Ne jamais incorporer de clé privée dans le binaire client. Seule la **clé publique ED25519** de l'éditeur y est scellée.
- Calcul de l'empreinte matérielle :
  $$\text{DeviceID} = \text{SHA256}(\text{CPU\_ID} \mathbin{\Vert} \text{Motherboard\_UUID} \mathbin{\Vert} \text{MAC\_Address})$$
- Tolérance de variation : 1 composant sur 3 afin de ne pas verrouiller l'auteur en cas de changement de carte réseau.

## 4. Compilation & Vérification Continue
Avant de soumettre du code Rust :
- Exécuter impérativement `cargo clippy --all-targets -- -D warnings` (0 avertissement toléré).
- Vérifier la non-régression des tests unitaires (`cargo test`).
