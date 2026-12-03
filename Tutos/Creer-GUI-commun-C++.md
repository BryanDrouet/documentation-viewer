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

```cpp
#pragma once
#include <windows.h>
#include <dwmapi.h>
#include <iostream>
#include <streambuf>
#include <string>
#include <thread>
#include <atomic>
#include <cstdlib>

#pragma comment(lib, "dwmapi.lib")

using namespace std;

class FluxGUI : public streambuf
{
private:
    HWND hOutput;
    string tampon;

    void viderTampon()
    {
        if (tampon.empty() || hOutput == NULL) return;

        string texteWin;
        for (char c : tampon)
        {
            if (c == '\n') texteWin += "\r\n";
            else texteWin += c;
        }
        tampon.clear();

        int len = GetWindowTextLengthA(hOutput);
        SendMessageA(hOutput, EM_SETSEL, (WPARAM)len, (LPARAM)len);
        SendMessageA(hOutput, EM_REPLACESEL, FALSE, (LPARAM)texteWin.c_str());
    }

protected:
    int overflow(int c) override
    {
        if (c != EOF)
        {
            tampon += (char)c;
            if (c == '\n') viderTampon();
        }
        return c;
    }

    int sync() override
    {
        viderTampon();
        return 0;
    }

public:
    FluxGUI(HWND sortie = NULL) : hOutput(sortie) {}
    void setHandle(HWND sortie) { hOutput = sortie; }
};

struct EtatGUI
{
    HWND hwnd = NULL;
    HWND hLabelArgs = NULL;
    HWND hInput = NULL;
    HWND hBtnRun = NULL;
    HWND hLabelOut = NULL;
    HWND hBtnCopy = NULL;
    HWND hOutput = NULL;
    HFONT fontUI = NULL;
    HFONT fontBold = NULL;
    HFONT fontCode = NULL;
    HBRUSH brushBg = NULL;
    HBRUSH brushSurface = NULL;
    WNDPROC oldInputProc = nullptr;
    string titre = "";
    string argsInitiaux = "";
    atomic<bool> prete{ false };
    thread threadFenetre;
    FluxGUI flux;
    streambuf* ancienCout = nullptr;
};

inline EtatGUI& getEtatGUI()
{
    static EtatGUI etat;
    return etat;
}

inline void relancerProgramme()
{
    EtatGUI& etat = getEtatGUI();
    char buffer[2048];
    GetWindowTextA(etat.hInput, buffer, 2048);

    char cheminExe[MAX_PATH];
    GetModuleFileNameA(NULL, cheminExe, MAX_PATH);

    ShellExecuteA(NULL, "open", cheminExe, buffer, NULL, SW_SHOW);
    ExitProcess(0);
}

inline void copierSortie()
{
    EtatGUI& etat = getEtatGUI();
    int len = GetWindowTextLengthA(etat.hOutput);
    if (len <= 0) return;

    string texte(len + 1, '\0');
    GetWindowTextA(etat.hOutput, &texte[0], len + 1);

    if (OpenClipboard(etat.hwnd))
    {
        EmptyClipboard();
        HGLOBAL hMem = GlobalAlloc(GMEM_MOVEABLE, len + 1);
        if (hMem)
        {
            memcpy(GlobalLock(hMem), texte.c_str(), len + 1);
            GlobalUnlock(hMem);
            SetClipboardData(CF_TEXT, hMem);
        }
        CloseClipboard();
        SetWindowTextA(etat.hBtnCopy, "Copie !");
    }
}

inline LRESULT CALLBACK InputSubclassProc(HWND hwnd, UINT uMsg, WPARAM wParam, LPARAM lParam)
{
    if (uMsg == WM_KEYDOWN && wParam == VK_RETURN)
    {
        relancerProgramme();
        return 0;
    }
    if (uMsg == WM_CHAR && wParam == VK_RETURN)
    {
        return 0;
    }
    return CallWindowProcA(getEtatGUI().oldInputProc, hwnd, uMsg, wParam, lParam);
}

inline void organiserLayout(HWND hwnd)
{
    EtatGUI& etat = getEtatGUI();
    RECT rc;
    GetClientRect(hwnd, &rc);
    int w = rc.right - rc.left;
    int h = rc.bottom - rc.top;
    int marge = 20;
    int btnRunW = 115;
    int btnCopyW = 90;
    int inputH = 30;

    if (etat.hLabelArgs) MoveWindow(etat.hLabelArgs, marge, 16, w - 2 * marge, 20, TRUE);
    if (etat.hInput) MoveWindow(etat.hInput, marge, 40, w - 2 * marge - btnRunW - 10, inputH, TRUE);
    if (etat.hBtnRun) MoveWindow(etat.hBtnRun, w - marge - btnRunW, 40, btnRunW, inputH, TRUE);

    if (etat.hLabelOut) MoveWindow(etat.hLabelOut, marge, 88, 220, 20, TRUE);
    if (etat.hBtnCopy) MoveWindow(etat.hBtnCopy, w - marge - btnCopyW, 84, btnCopyW, 24, TRUE);
    if (etat.hOutput) MoveWindow(etat.hOutput, marge, 114, w - 2 * marge, h - 114 - marge, TRUE);
}

inline LRESULT CALLBACK WindowProc(HWND hwnd, UINT uMsg, WPARAM wParam, LPARAM lParam)
{
    EtatGUI& etat = getEtatGUI();

    switch (uMsg)
    {
    case WM_CREATE:
    {
        etat.hwnd = hwnd;
        BOOL dark = TRUE;
        DwmSetWindowAttribute(hwnd, 20, &dark, sizeof(dark));

        etat.brushBg = CreateSolidBrush(RGB(24, 24, 27));
        etat.brushSurface = CreateSolidBrush(RGB(39, 39, 42));

        etat.fontUI = CreateFontA(16, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
            OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH, "Segoe UI");
        etat.fontBold = CreateFontA(15, 0, 0, 0, FW_SEMIBOLD, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
            OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH, "Segoe UI");
        etat.fontCode = CreateFontA(16, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
            OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, FIXED_PITCH, "Consolas");

        etat.hLabelArgs = CreateWindowA("STATIC", "Arguments de lancement", WS_VISIBLE | WS_CHILD, 0, 0, 0, 0, hwnd, NULL, NULL, NULL);
        etat.hInput = CreateWindowExA(WS_EX_CLIENTEDGE, "EDIT", etat.argsInitiaux.c_str(),
            WS_VISIBLE | WS_CHILD | ES_AUTOHSCROLL, 0, 0, 0, 0, hwnd, NULL, NULL, NULL);
        etat.hBtnRun = CreateWindowA("BUTTON", "Relancer",
            WS_VISIBLE | WS_CHILD | BS_OWNERDRAW, 0, 0, 0, 0, hwnd, (HMENU)1, NULL, NULL);

        etat.hLabelOut = CreateWindowA("STATIC", "Sortie du programme", WS_VISIBLE | WS_CHILD, 0, 0, 0, 0, hwnd, NULL, NULL, NULL);
        etat.hBtnCopy = CreateWindowA("BUTTON", "Copier",
            WS_VISIBLE | WS_CHILD | BS_OWNERDRAW, 0, 0, 0, 0, hwnd, (HMENU)2, NULL, NULL);
        etat.hOutput = CreateWindowExA(WS_EX_CLIENTEDGE, "EDIT", "",
            WS_VISIBLE | WS_CHILD | ES_MULTILINE | ES_AUTOVSCROLL | ES_READONLY | WS_VSCROLL, 0, 0, 0, 0, hwnd, NULL, NULL, NULL);

        SendMessageA(etat.hLabelArgs, WM_SETFONT, (WPARAM)etat.fontBold, TRUE);
        SendMessageA(etat.hInput, WM_SETFONT, (WPARAM)etat.fontCode, TRUE);
        SendMessageA(etat.hBtnRun, WM_SETFONT, (WPARAM)etat.fontBold, TRUE);
        SendMessageA(etat.hLabelOut, WM_SETFONT, (WPARAM)etat.fontBold, TRUE);
        SendMessageA(etat.hBtnCopy, WM_SETFONT, (WPARAM)etat.fontUI, TRUE);
        SendMessageA(etat.hOutput, WM_SETFONT, (WPARAM)etat.fontCode, TRUE);

        etat.oldInputProc = (WNDPROC)SetWindowLongPtrA(etat.hInput, GWLP_WNDPROC, (LONG_PTR)InputSubclassProc);

        organiserLayout(hwnd);
        etat.flux.setHandle(etat.hOutput);
        etat.prete = true;
        break;
    }
    case WM_SIZE:
        organiserLayout(hwnd);
        break;
    case WM_GETMINMAXINFO:
    {
        MINMAXINFO* mmi = (MINMAXINFO*)lParam;
        mmi->ptMinTrackSize.x = 480;
        mmi->ptMinTrackSize.y = 320;
        break;
    }
    case WM_CTLCOLORSTATIC:
    {
        HDC hdc = (HDC)wParam;
        HWND ctrl = (HWND)lParam;
        if (ctrl == etat.hOutput)
        {
            SetTextColor(hdc, RGB(244, 244, 245));
            SetBkColor(hdc, RGB(39, 39, 42));
            return (INT_PTR)etat.brushSurface;
        }
        SetTextColor(hdc, RGB(161, 161, 170));
        SetBkColor(hdc, RGB(24, 24, 27));
        return (INT_PTR)etat.brushBg;
    }
    case WM_CTLCOLOREDIT:
    {
        HDC hdc = (HDC)wParam;
        SetTextColor(hdc, RGB(244, 244, 245));
        SetBkColor(hdc, RGB(39, 39, 42));
        return (INT_PTR)etat.brushSurface;
    }
    case WM_DRAWITEM:
    {
        DRAWITEMSTRUCT* dis = (DRAWITEMSTRUCT*)lParam;
        bool isPrimary = (dis->CtlID == 1);
        bool isPressed = (dis->itemState & ODS_SELECTED);

        COLORREF bgColor = isPrimary
            ? (isPressed ? RGB(29, 78, 216) : RGB(37, 99, 235))
            : (isPressed ? RGB(82, 82, 91) : RGB(63, 63, 70));

        HBRUSH brush = CreateSolidBrush(bgColor);
        HPEN pen = CreatePen(PS_SOLID, 1, bgColor);
        SelectObject(dis->hDC, brush);
        SelectObject(dis->hDC, pen);
        RoundRect(dis->hDC, dis->rcItem.left, dis->rcItem.top, dis->rcItem.right, dis->rcItem.bottom, 6, 6);

        char texteBtn[64];
        GetWindowTextA(dis->hwndItem, texteBtn, 64);
        SetBkMode(dis->hDC, TRANSPARENT);
        SetTextColor(dis->hDC, RGB(255, 255, 255));
        DrawTextA(dis->hDC, texteBtn, -1, &dis->rcItem, DT_CENTER | DT_VCENTER | DT_SINGLELINE);

        DeleteObject(brush);
        DeleteObject(pen);
        return TRUE;
    }
    case WM_COMMAND:
        if (LOWORD(wParam) == 1) relancerProgramme();
        else if (LOWORD(wParam) == 2) copierSortie();
        break;
    case WM_DESTROY:
        DeleteObject(etat.brushBg);
        DeleteObject(etat.brushSurface);
        DeleteObject(etat.fontUI);
        DeleteObject(etat.fontBold);
        DeleteObject(etat.fontCode);
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcA(hwnd, uMsg, wParam, lParam);
}

inline void attendreFermetureGUI()
{
    EtatGUI& etat = getEtatGUI();
    cout.flush();
    if (etat.ancienCout != nullptr)
    {
        cout.rdbuf(etat.ancienCout);
        etat.ancienCout = nullptr;
    }
    if (etat.threadFenetre.joinable())
    {
        etat.threadFenetre.join();
    }
}

inline string detecterNomProjet()
{
    char cheminExe[MAX_PATH];
    GetModuleFileNameA(NULL, cheminExe, MAX_PATH);
    string chemin(cheminExe);
    size_t slash = chemin.find_last_of("\\/");
    string fichier = (slash != string::npos) ? chemin.substr(slash + 1) : chemin;
    size_t point = fichier.find_last_of('.');
    return (point != string::npos) ? fichier.substr(0, point) : fichier;
}

inline void GUI(const char* titreFenetre = nullptr)
{
    static bool dejaLance = false;
    if (dejaLance) return;
    dejaLance = true;

    EtatGUI& etat = getEtatGUI();
    etat.titre = (titreFenetre != nullptr && titreFenetre[0] != '\0') ? titreFenetre : detecterNomProjet();

    if (__argc > 1 && __argv != nullptr)
    {
        for (int i = 1; i < __argc; i++)
        {
            etat.argsInitiaux += __argv[i];
            if (i < __argc - 1) etat.argsInitiaux += " ";
        }
    }

    FreeConsole();

    etat.threadFenetre = thread([]() {
        EtatGUI& e = getEtatGUI();
        HINSTANCE hInstance = GetModuleHandle(NULL);

        WNDCLASSA wc = {};
        wc.lpfnWndProc = WindowProc;
        wc.hInstance = hInstance;
        wc.lpszClassName = "InterfaceGUICPP";
        wc.hbrBackground = CreateSolidBrush(RGB(24, 24, 27));
        wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        RegisterClassA(&wc);

        HWND hwnd = CreateWindowExA(0, "InterfaceGUICPP", e.titre.c_str(), WS_OVERLAPPEDWINDOW,
            CW_USEDEFAULT, CW_USEDEFAULT, 680, 460, NULL, NULL, hInstance, NULL);

        ShowWindow(hwnd, SW_SHOW);

        MSG msg = {};
        while (GetMessage(&msg, NULL, 0, 0))
        {
            TranslateMessage(&msg);
            DispatchMessage(&msg);
        }
    });

    while (!etat.prete)
    {
        Sleep(5);
    }

    etat.ancienCout = cout.rdbuf(&etat.flux);
    atexit(attendreFermetureGUI);
}
```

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
