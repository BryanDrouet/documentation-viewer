# Tutoriel : Créer une interface graphique commune en C++ (Visual Studio 2022)

> **Fiche pratique — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Objectif** — Transformer n'importe quelle application console C++ en application fenêtrée sous **Visual Studio 2022** grâce à un en-tête unique (`InterfaceGUI.h`), sans droits administrateur, sans dépendance externe et en conservant la structure habituelle de son code (`using namespace std;`, `cout`, `int main()` avec ou sans arguments).

---

## Table des matières

1. [Principe de fonctionnement](#1-principe-de-fonctionnement)
2. [Étape 1 — Créer la bibliothèque commune `InterfaceGUI.h`](#2-étape-1--créer-la-bibliothèque-commune-interfaceguih)
3. [Étape 2 — Déclarer la bibliothèque par défaut dans Visual Studio 2022](#3-étape-2--déclarer-la-bibliothèque-par-défaut-dans-visual-studio-2022)
4. [Étape 3 — Exemple général : programme « Hello World » sans arguments](#4-étape-3--exemple-général--programme--hello-world--sans-arguments)
5. [Étape 4 — Cas d'un programme avec arguments (`argc` / `argv`)](#5-étape-4--cas-dun-programme-avec-arguments-argc--argv)
6. [Changer de poste informatique (portabilité OneDrive)](#6-changer-de-poste-informatique-portabilité-onedrive)
7. [Dépannage rapide](#7-dépannage-rapide)
8. [Résumé — Ce qu'il faut retenir](#8-résumé--ce-quil-faut-retenir)

---

## 1. Principe de fonctionnement

Plutôt que de réécrire chaque TP avec une bibliothèque graphique complexe, l'en-tête **`InterfaceGUI.h`** s'appuie directement sur l'**API Win32** intégrée à Windows et agit comme une enveloppe transparente autour de ton code console :

1. **Masquage de la console :** Au démarrage, la fenêtre noire du terminal est fermée (`FreeConsole()`) et remplacée par une fenêtre Windows native.
2. **Simulation des arguments :** Une zone de saisie en haut de la fenêtre permet de taper les arguments comme dans un terminal (facultatif si ton programme n'utilise pas `argc`/`argv`).
3. **Capture automatique de `cout` :** Lorsque tu cliques sur **Exécuter**, le flux standard `std::cout` est temporairement redirigé vers un tampon mémoire (`std::stringstream`), puis affiché dans la zone de résultat de la fenêtre.

```
[Zone de saisie (argv)] ──▶ [Ton code C++ (cout)] ──▶ [Zone d'affichage graphique]
```

---

## 2. Étape 1 — Créer la bibliothèque commune `InterfaceGUI.h`

Enregistre ce fichier **une seule fois** dans ton dossier synchronisé OneDrive (par exemple : `C:\Users\bdrouet\OneDrive - Saint Gabriel-Saint Michel\2026-2027\Cano\InterfaceGUI.h`).

Cette version gère automatiquement **les deux signatures** de programme : **sans arguments** (`int monProgramme()`) et **avec arguments** (`int monProgramme(int argc, char* argv[])`).

```cpp
#pragma once
#include <windows.h>
#include <iostream>
#include <sstream>
#include <vector>
#include <string>

using namespace std;

typedef int (*FonctionMainSansArgs)();
typedef int (*FonctionMainAvecArgs)(int, char* []);

struct ConfigGUI
{
    FonctionMainSansArgs fonctionSansArgs;
    FonctionMainAvecArgs fonctionAvecArgs;
    HWND hInput;
    HWND hOutput;
    string nomProjet;
};

inline LRESULT CALLBACK WindowProc(HWND hwnd, UINT uMsg, WPARAM wParam, LPARAM lParam)
{
    ConfigGUI* config = (ConfigGUI*)GetWindowLongPtr(hwnd, GWLP_USERDATA);

    switch (uMsg)
    {
    case WM_CREATE:
    {
        CREATESTRUCT* cs = (CREATESTRUCT*)lParam;
        config = (ConfigGUI*)cs->lpCreateParams;
        SetWindowLongPtr(hwnd, GWLP_USERDATA, (LONG_PTR)config);

        CreateWindowA("STATIC", "Arguments (optionnel) :", WS_VISIBLE | WS_CHILD, 15, 15, 200, 20, hwnd, NULL, NULL, NULL);
        config->hInput = CreateWindowA("EDIT", "", WS_VISIBLE | WS_CHILD | WS_BORDER | ES_AUTOHSCROLL, 15, 40, 440, 25, hwnd, NULL, NULL, NULL);
        CreateWindowA("BUTTON", "Executer", WS_VISIBLE | WS_CHILD | BS_DEFPUSHBUTTON, 465, 40, 100, 25, hwnd, (HMENU)1, NULL, NULL);

        CreateWindowA("STATIC", "Sortie console (cout) :", WS_VISIBLE | WS_CHILD, 15, 80, 200, 20, hwnd, NULL, NULL, NULL);
        config->hOutput = CreateWindowA("EDIT", "", WS_VISIBLE | WS_CHILD | WS_BORDER | ES_MULTILINE | ES_AUTOVSCROLL | ES_READONLY | WS_VSCROLL, 15, 105, 550, 240, hwnd, NULL, NULL, NULL);
        break;
    }
    case WM_COMMAND:
    {
        if (LOWORD(wParam) == 1 && config != nullptr)
        {
            // Redirection temporaire de cout vers un flux texte
            stringstream fluxSortie;
            streambuf* ancienCout = cout.rdbuf(fluxSortie.rdbuf());

            if (config->fonctionSansArgs != nullptr)
            {
                config->fonctionSansArgs();
            }
            else if (config->fonctionAvecArgs != nullptr)
            {
                char buffer[1024];
                GetWindowTextA(config->hInput, buffer, 1024);

                vector<string> args;
                args.push_back(config->nomProjet);
                stringstream ss(buffer);
                string mot;
                while (ss >> mot) args.push_back(mot);

                vector<char*> argvSimule;
                for (size_t i = 0; i < args.size(); i++)
                    argvSimule.push_back((char*)args[i].c_str());

                config->fonctionAvecArgs((int)argvSimule.size(), argvSimule.data());
            }

            // Restauration de cout et conversion des sauts de ligne pour Windows
            cout.rdbuf(ancienCout);
            string resultat = fluxSortie.str();
            string resultatWin;
            for (char c : resultat)
            {
                if (c == '\n') resultatWin += "\r\n";
                else resultatWin += c;
            }
            SetWindowTextA(config->hOutput, resultatWin.c_str());
        }
        break;
    }
    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcA(hwnd, uMsg, wParam, lParam);
}

inline int creerFenetreGUI(const char* titreFenetre, ConfigGUI& config)
{
    FreeConsole();
    HINSTANCE hInstance = GetModuleHandle(NULL);

    WNDCLASSA wc = {};
    wc.lpfnWndProc = WindowProc;
    wc.hInstance = hInstance;
    wc.lpszClassName = "ClasseInterfaceCPP";
    wc.hbrBackground = (HBRUSH)(COLOR_WINDOW + 1);
    wc.hCursor = LoadCursor(NULL, IDC_ARROW);
    RegisterClassA(&wc);

    HWND hwnd = CreateWindowExA(0, "ClasseInterfaceCPP", titreFenetre, WS_OVERLAPPEDWINDOW & ~WS_THICKFRAME,
        CW_USEDEFAULT, CW_USEDEFAULT, 595, 400, NULL, NULL, hInstance, &config);

    ShowWindow(hwnd, SW_SHOW);

    MSG msg = {};
    while (GetMessage(&msg, NULL, 0, 0))
    {
        TranslateMessage(&msg);
        DispatchMessage(&msg);
    }
    return 0;
}

// Surcharge 1 : pour les programmes sans arguments -> int monProgramme()
inline int lancerInterface(const char* titreFenetre, FonctionMainSansArgs codeProjet)
{
    ConfigGUI config = { codeProjet, nullptr, NULL, NULL, titreFenetre };
    return creerFenetreGUI(titreFenetre, config);
}

// Surcharge 2 : pour les programmes avec arguments -> int monProgramme(int argc, char* argv[])
inline int lancerInterface(const char* titreFenetre, FonctionMainAvecArgs codeProjet)
{
    ConfigGUI config = { nullptr, codeProjet, NULL, NULL, titreFenetre };
    return creerFenetreGUI(titreFenetre, config);
}
```

---

## 3. Étape 2 — Déclarer la bibliothèque par défaut dans Visual Studio 2022

Pour éviter d'avoir besoin des droits administrateur sur les postes de l'établissement et rendre `#include <InterfaceGUI.h>` disponible dans **tous tes projets** (actuels et futurs), on utilise un fichier **`Directory.Build.props`** à la racine du dossier de projets Visual Studio.

1. Ouvre l'Explorateur de fichiers Windows et va dans le dossier racine de tes dépôts Visual Studio :
   ```text
   C:\Users\bdrouet\source\repos
   ```
2. Crée un nouveau fichier nommé exactement **`Directory.Build.props`** *(attention : remplace bien l'extension `.txt` par `.props`)*.
3. Ouvre ce fichier avec Notepad++ ou le Bloc-notes, colle le contenu suivant et enregistre (`Ctrl + S`) :

```xml
<Project>
  <PropertyGroup>
    <IncludePath>$(USERPROFILE)\OneDrive - Saint Gabriel-Saint Michel\2026-2027\Cano;$(IncludePath)</IncludePath>
  </PropertyGroup>
</Project>
```

> 💡 **Pourquoi `$(USERPROFILE)` ?** Cette variable Windows s'adapte automatiquement au nom de ta session sur n'importe quel ordinateur, sans avoir à modifier le chemin.

4. Si un projet est déjà ouvert dans Visual Studio 2022 : dans l'**Explorateur de solutions**, fais un clic droit sur le projet > **Décharger le projet**, puis clic droit > **Recharger le projet**.

---

## 4. Étape 3 — Exemple général : programme « Hello World » sans arguments

Pour n'importe quel projet classique qui n'utilise pas d'arguments en ligne de commande :
1. Ajoute `#include <InterfaceGUI.h>` en haut du fichier.
2. Renomme ton `int main()` habituel en **`int monProgramme()`** sans modifier son contenu.
3. Ajoute le bloc `int main()` de 4 lignes tout en bas.

```cpp
#include <InterfaceGUI.h>
#include <iostream>

using namespace std;

// Ton programme habituel (juste renomme en monProgramme)
int monProgramme()
{
    cout << "Hello World !" << endl;
    cout << "Bienvenue dans mon interface graphique C++." << endl;
    return 0;
}

// Bloc identique a coller dans tous tes projets
int main()
{
    return lancerInterface("Mon Premier Programme", monProgramme);
}
```

### Exécution
1. Appuie sur **`F5`** (ou clique sur **Débogeur Windows local**).
2. La console noire disparaît et la fenêtre **Mon Premier Programme** s'ouvre.
3. Clique sur **Exécuter** : `Hello World !` s'affiche directement dans le cadre du bas.

---

## 5. Étape 4 — Cas d'un programme avec arguments (`argc` / `argv`)

Si ton projet attend des arguments en ligne de commande, garde exactement la même structure en conservant `(int argc, char* argv[])` sur `monProgramme` :

```cpp
#define _CRT_SECURE_NO_WARNINGS
#include <InterfaceGUI.h>
#include <iostream>

using namespace std;

int monProgramme(int argc, char* argv[])
{
    cout << "Nombre d'arguments recus : " << argc - 1 << endl;
    for (int i = 1; i < argc; i++)
    {
        cout << "Argument [" << i << "] : " << argv[i] << endl;
    }
    return 0;
}

int main()
{
    return lancerInterface("Programme avec Arguments", monProgramme);
}
```

Il suffit ensuite de saisir les arguments séparés par des espaces dans le champ du haut (ex. `Bonjour Les IR2`) avant de cliquer sur **Exécuter**.

---

## 6. Changer de poste informatique (portabilité OneDrive)

Comme `InterfaceGUI.h` est stocké sur ton **OneDrive**, il te suit automatiquement sur tous les ordinateurs :

1. Garde une copie du fichier **`Directory.Build.props`** dans ton dossier OneDrive (`Cano`).
2. Lorsque tu t'installes sur un nouveau PC, copie simplement `Directory.Build.props` dans `C:\Users\<ta_session>\source\repos\`.
3. Tous tes projets Visual Studio 2022 reconnaîtront immédiatement `#include <InterfaceGUI.h>` sans aucun réglage supplémentaire.

---

## 7. Dépannage rapide

| Problème | Cause probable | Solution |
|---|---|---|
| `Impossible d'ouvrir le fichier source "InterfaceGUI.h"` | Le projet était ouvert avant la création de `Directory.Build.props` ou le fichier s'appelle `.props.txt`. | Vérifie que l'extension est bien `.props`, puis fais **Décharger** > **Recharger le projet**. |
| `lancerInterface : aucun appel de fonction surchargée` | La fonction passée en paramètre n'a pas le bon type de retour (`void` au lieu de `int`). | Vérifie que ta fonction commence bien par **`int monProgramme()`** et se termine par `return 0;`. |
| Le texte ne s'affiche pas dans la fenêtre | Le programme utilise `printf` au lieu de `cout`. | `InterfaceGUI.h` capture le flux C++ `cout` : remplace `printf(...)` par `cout << ...`. |
| Caractères accentués mal affichés (`é`, `à`) | Encodage console CP850 vs Windows ANSI. | Évite les accents dans les chaînes littérales C++ ou ajoute `SetConsoleOutputCP(1252);`. |

---

## 8. Résumé — Ce qu'il faut retenir

| Élément | Rôle |
|---|---|
| **`InterfaceGUI.h`** | Bibliothèque maison unique stockée sur OneDrive qui crée la fenêtre Windows et redirige `cout`. |
| **`Directory.Build.props`** | Fichier placé dans `source\repos` qui ajoute automatiquement ton dossier OneDrive aux chemins Include de Visual Studio 2022 sans droits admin. |
| **`int monProgramme()`** | Ton ancien `main()` renommé, avec ou sans `(int argc, char* argv[])`. |
| **`lancerInterface("Titre", monProgramme)`** | L'unique ligne à appeler dans `int main()` pour démarrer l'interface graphique. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
