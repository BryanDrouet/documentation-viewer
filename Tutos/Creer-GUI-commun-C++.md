# Tutoriel : Créer une interface graphique commune en C++ (Visual Studio 2022)

> **Fiche pratique — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Objectif** — Transformer n'importe quelle application console C++ en application fenêtrée moderne sous **Visual Studio 2022** grâce à un fichier d'en-tête unique (`InterfaceGUI.h`), sans droits administrateur, sans installation externe, et en ajoutant simplement **`GUI();`** dans `main()` — que le programme utilise des arguments (`argc` / `argv`) ou non.

---

## Table des matières

1. [Principe de fonctionnement](#1-principe-de-fonctionnement)
2. [Étape 1 — Créer la bibliothèque commune `InterfaceGUI.h`](#2-étape-1--créer-la-bibliothèque-commune-interfaceguih)
3. [Étape 2 — Déclarer la bibliothèque par défaut dans Visual Studio 2022](#3-étape-2--déclarer-la-bibliothèque-par-défaut-dans-visual-studio-2022)
4. [Étape 3 — Utilisation dans un projet (avec ou sans arguments)](#4-étape-3--utilisation-dans-un-projet-avec-ou-sans-arguments)
5. [Personnalisation de l'interface](#5-personnalisation-de-linterface)
6. [Changer de poste informatique (portabilité)](#6-changer-de-poste-informatique-portabilité)
7. [Dépannage rapide](#7-dépannage-rapide)
8. [Résumé — Ce qu'il faut retenir](#8-résumé--ce-quil-faut-retenir)

---

## 1. Principe de fonctionnement

Plutôt que de réécrire chaque projet console avec une bibliothèque graphique lourde, l'en-tête **`InterfaceGUI.h`** s'appuie directement sur l'**API Win32** et **DWM** (*Desktop Window Manager*) intégrées à Windows :

1. **Masquage automatique de la console :** Dès l'appel à `GUI();`, la fenêtre noire du terminal est fermée (`FreeConsole()`) et remplacée par une fenêtre Windows native au thème sombre.
2. **Thread graphique indépendant :** La fenêtre tourne dans un fil d'exécution dédié (`std::thread`) et maintient le programme ouvert à la fin de `main()` jusqu'à ce que l'utilisateur ferme la fenêtre.
3. **Redirection en direct de `cout` :** Tout ce qui est envoyé dans `cout` s'affiche instantanément dans la zone de sortie de la fenêtre.
4. **Détection automatique des arguments :** La bibliothèque lit directement les variables internes de Visual Studio (`__argc` et `__argv`). Un champ en haut de la fenêtre permet de saisir ou modifier les arguments et de relancer le programme d'un clic (ou avec la touche **Entrée**), sans changer une seule ligne de code entre un projet avec arguments et un projet sans arguments.

```
[Appel GUI();] ──▶ [Fermeture console] ──▶ [Ouverture fenêtre Win32]
                                                    │
[Champ Arguments (argv)] ──▶ [Code main() + cout] ──┴──▶ [Zone d'affichage]
```

---

## 2. Étape 1 — Créer la bibliothèque commune `InterfaceGUI.h`

Crée un dossier dédié à tes bibliothèques C++ personnelles dans ton espace utilisateur ou ton espace cloud synchronisé (par exemple : `C:\Users\<VotreNom>\Documents\BibliothequesCPP\`), puis enregistre à l'intérieur le fichier **`InterfaceGUI.h`** avec le code complet suivant :
[Voir ce lien](https://saintgab-my.sharepoint.com/:u:/g/personal/bdrouet_saint-gab_com/IQBeeG1cJ0_xTbzddrqrlcpAASZEzJGR7M60i8JV_9O2I0o?e=fA5PEF)

---

## 3. Étape 2 — Déclarer la bibliothèque par défaut dans Visual Studio 2022

Pour que `#include <InterfaceGUI.h>` soit reconnu automatiquement dans **tous tes projets Visual Studio 2022** sans droits administrateur, on utilise le mécanisme natif MSBuild **`Directory.Build.props`**.

1. Ouvre l'Explorateur de fichiers Windows et rends-toi dans le dossier racine où Visual Studio stocke tes projets :
   ```text
   C:\Users\<VotreNom>\source\repos
   ```
2. Crée un nouveau fichier texte et renomme-le exactement **`Directory.Build.props`** *(veillez à bien remplacer l'extension `.txt` par `.props`)*.
3. Ouvre `Directory.Build.props` avec un éditeur de texte (Bloc-notes, Notepad++, VS Code), colle le bloc XML suivant en adaptant le chemin vers ton dossier `BibliothequesCPP`, puis enregistre (`Ctrl + S`) :

```xml
<Project>
  <PropertyGroup>
    <IncludePath>$(USERPROFILE)\Documents\BibliothequesCPP;$(IncludePath)</IncludePath>
  </PropertyGroup>
</Project>
```

> 💡 **Astuce portabilité :** L'utilisation de la macro **`$(USERPROFILE)`** (au lieu d'écrire `C:\Users\VotreNom`) permet au fichier de fonctionner automatiquement sur n'importe quel compte utilisateur Windows.

4. Si un projet était déjà ouvert dans Visual Studio 2022 : dans l'**Explorateur de solutions**, fais un clic droit sur le projet > **Décharger le projet**, puis clic droit > **Recharger le projet**.

---

## 4. Étape 3 — Utilisation dans un projet (avec ou sans arguments)

L'intégration est **strictement identique** quel que soit le projet : il suffit d'ajouter `#include <InterfaceGUI.h>` en haut du fichier principal et d'appeler **`GUI();`** au début de `main()`.

### Exemple général : programme « Hello World » sans arguments

```cpp
#include <InterfaceGUI.h>
#include <iostream>

using namespace std;

int main()
{
    GUI();

    cout << "Hello World !" << endl;
    cout << "Interface graphique activee avec succes." << endl;

    return 0;
}
```

### Exemple avec arguments en ligne de commande (`argc` / `argv`)

Aucune modification n'est requise dans l'appel à `GUI();` : la bibliothèque détecte automatiquement les arguments passés au programme.

```cpp
#include <InterfaceGUI.h>
#include <iostream>

using namespace std;

int main(int argc, char* argv[])
{
    GUI();

    cout << "Nombre d'arguments recus : " << argc - 1 << endl;
    for (int i = 1; i < argc; i++)
    {
        cout << "Argument [" << i << "] : " << argv[i] << endl;
    }

    return 0;
}
```

### Utilisation de la fenêtre à l'exécution
1. Lance le programme dans Visual Studio 2022 avec **`F5`** (ou **Débogeur Windows local**).
2. La fenêtre s'ouvre avec le nom de ton exécutable comme titre et affiche immédiatement la sortie de `cout`.
3. Pour tester des arguments : tape-les dans le champ **Arguments de lancement** (séparés par des espaces) et appuie sur **Entrée** ou clique sur **Relancer**.
4. Clique sur **Copier** pour copier l'intégralité de la sortie dans le presse-papiers Windows.

---

## 5. Personnalisation de l'interface

### 5.1 Définir un titre de fenêtre personnalisé
Par défaut, `GUI();` utilise le nom du fichier `.exe`. Tu peux passer un titre personnalisé entre guillemets si tu le souhaites :

```cpp
GUI("Analyseur de trames reseau");
```

### 5.2 Modifier les dimensions ou les couleurs dans `InterfaceGUI.h`
Si tu veux adapter le style visuel pour tous tes projets en une seule fois, modifie directement ces lignes dans `InterfaceGUI.h` :

| Élément | Ligne dans `InterfaceGUI.h` | Valeur par défaut |
|---|---|---|
| **Taille initiale de la fenêtre** | `CreateWindowExA(..., 680, 460, ...)` | `680` px de large × `460` px de haut |
| **Couleur de fond principale** | `etat.brushBg = CreateSolidBrush(RGB(24, 24, 27));` | Gris anthracite foncé (`#18181B`) |
| **Couleur des zones de texte** | `etat.brushSurface = CreateSolidBrush(RGB(39, 39, 42));` | Gris ardoise (`#27272A`) |
| **Couleur du bouton principal** | `RGB(37, 99, 235)` | Bleu (`#2563EB`) |
| **Police de la console** | `CreateFontA(16, ..., "Consolas")` | `Consolas` taille `16` |

---

## 6. Changer de poste informatique (portabilité)

Si tu travailles sur plusieurs postes (PC personnel, ordinateurs d'une salle de TP) :

1. Place le dossier contenant `InterfaceGUI.h` dans un espace synchronisé (OneDrive, Google Drive, clé USB ou dépôt Git).
2. Conserve une copie de ton fichier **`Directory.Build.props`** dans ce même dossier.
3. Sur chaque nouveau poste, copie simplement `Directory.Build.props` dans `C:\Users\<VotreNom>\source\repos\`. Tous tes projets Visual Studio 2022 reconnaîtront immédiatement `#include <InterfaceGUI.h>`.

---

## 7. Dépannage rapide

| Problème | Cause probable | Solution |
|---|---|---|
| `Impossible d'ouvrir le fichier source "InterfaceGUI.h"` | Le projet était ouvert avant la création de `Directory.Build.props` ou le fichier porte une double extension `.props.txt`. | Vérifie que l'extension est bien `.props`, puis fais clic droit sur le projet > **Décharger le projet** > **Recharger le projet**. |
| La sortie `cout` n'apparaît pas | Le programme utilise la fonction C `printf()` au lieu de `cout`, ou `GUI();` a été appelé après les `cout`. | Place toujours **`GUI();` en première ligne** de `main()` et utilise `cout << ...`. |
| Les caractères accentués s'affichent mal (`é`, `à`) | Différence d'encodage entre le fichier source UTF-8 et l'API ANSI Windows (`CreateWindowA`). | Enregistre ton fichier `.cpp` en **Windows-1252** ou remplace `CreateWindowA` / `SetWindowTextA` par les variantes Unicode (`W`) si besoin. |
| La fenêtre se ferme immédiatement | L'appel à `GUI();` a été oublié ou placé dans une condition non exécutée. | Vérifie que `GUI();` est bien exécuté avant le `return 0;` de `main()`. |

---

## 8. Résumé — Ce qu'il faut retenir

| Élément | Rôle |
|---|---|
| **`InterfaceGUI.h`** | En-tête C++ autonome (Win32 + DWM) qui crée la fenêtre sombre et redirige `cout`. |
| **`Directory.Build.props`** | Fichier MSBuild placé dans `source\repos` qui déclare automatiquement ton dossier de bibliothèques dans tous tes projets Visual Studio 2022 sans droits administrateur. |
| **`GUI();`** | L'unique instruction à ajouter en début de `int main()`, identique pour les programmes avec ou sans arguments. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
