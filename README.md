# Documentation Viewer

Documentation Viewer est une vitrine web pour consulter des fichiers Markdown, TXT et CSV dans une interface moderne, rapide et responsive.

- Site en ligne: https://doc.bryan.ovh/
- Repository GitHub: https://github.com/BryanDrouet/documentation-viewer

## Ajouter un document

1. Déposer le fichier (`.md`, `.txt`, `.csv` ou `.tsv`) dans `Cours/`, `Tutos/` ou `ClubRadio-Mauléon/`.
2. Ajouter son chemin dans `documents.json` : c'est ce manifeste que le site lit au démarrage pour construire le menu, sans avoir à télécharger tous les documents.

## Modifier le site

Après une modification de `style.css` ou `script.js`, incrémenter le paramètre de version dans `index.html` (`style.css?v=2`, `script.js?v=2`) pour que les visiteurs récupèrent la nouvelle version malgré le cache du navigateur.
