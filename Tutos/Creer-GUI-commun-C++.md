# Tutoriel : Créer une interface graphique commune en C++ (Visual Studio 2022)

> **Fiche pratique — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Objectif** — Transformer n'importe quelle application console C++ en application fenêtrée moderne (thème sombre, fenêtre redimensionnable, bouton Copier) sous **Visual Studio 2022** grâce à un en-tête unique (`InterfaceGUI.h`), sans droits administrateur et en ajoutant simplement **`GUI();`** dans `int main()`, que le projet utilise ou non des arguments (`argc` / `argv`).

---

## Table des matières

1. [Principe de fonctionnement](#1-principe-de-fonctionnement)
2. [Étape 1 — Créer la bibliothèque commune `InterfaceGUI.h`](#2-étape-1--créer-la-bibliothèque-commune-interfaceguih)
3. [Étape 2 — Déclarer la bibliothèque par défaut dans Visual Studio 2022](#3-étape-2--déclarer-la-bibliothèque-par-défaut-dans-visual-studio-2022)
4. [Étape 3 — Utilisation universelle dans `int main()`](#4-étape-3--utilisation-universelle-dans-int-main)
5. [Changer de poste informatique (portabilité OneDrive)](#5-changer-de-poste-informatique-portabilité-onedrive)
6. [Dépannage rapide](#6-dépannage-rapide)
7. [Résumé — Ce qu'il faut retenir](#7-résumé--ce-quil-faut-retenir)

---

## 1. Principe de fonctionnement

L'en-tête **`InterfaceGUI.h`** s'appuie directement sur l'**API Win32** et **DWM** intégrées à Windows (aucune installation externe requise) pour remplacer automatiquement la console noire par une fenêtre graphique :

1. **Détection automatique du contexte :** La fonction `GUI()` récupère seule le nom de l'exécutable comme titre de fenêtre ainsi que les éventuels arguments passés au programme (`__argc` et `__argv`).
2. **Thread d'interface dédié :** La fenêtre s'ouvre en arrière-plan dès l'appel à `GUI();` et reste ouverte à la fin du `main()` jusqu'à ce que tu la fermes.
3. **Redirection en temps réel de `cout` :** Tout ce que ton programme affiche avec `cout` apparaît instantanément dans la zone de sortie graphique, avec la possibilité de relancer le programme avec de nouveaux arguments (bouton **Relancer** ou touche **Entrée**) ou de copier le résultat (bouton **Copier**).

```
[int main() + GUI();] ──▶ [Redirection cout] ──▶ [Fenêtre graphique Windows]
```

---

## 2. Étape 1 — Créer la bibliothèque commune `InterfaceGUI.h`

Enregistre ce fichier **une seule fois** dans ton dossier synchronisé OneDrive :
`C:\Users\bdrouet\OneDrive - Saint Gabriel-Saint Michel\2026-2027\Cano\InterfaceGUI.h`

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

Pour rendre `#include <InterfaceGUI.h>` accessible dans **tous tes projets** (actuels et futurs) sans avoir besoin des droits administrateur sur les postes de l'établissement, place un fichier **`Directory.Build.props`** à la racine de ton dossier de projets Visual Studio.

1. Ouvre l'Explorateur de fichiers Windows et va dans le dossier racine de tes dépôts Visual Studio :
   ```text
   C:\Users\bdrouet\source\repos
   ```
2. Crée un nouveau fichier nommé exactement **`Directory.Build.props`** *(vérifie que l'extension est bien `.props` et non `.props.txt`)*.
3. Ouvre ce fichier avec Notepad++ ou le Bloc-notes, colle le contenu suivant et enregistre (`Ctrl + S`) :

```xml
<Project>
  <PropertyGroup>
    <IncludePath>$(USERPROFILE)\OneDrive - Saint Gabriel-Saint Michel\2026-2027\Cano;$(IncludePath)</IncludePath>
  </PropertyGroup>
</Project>
```

> 💡 **Pourquoi `$(USERPROFILE)` ?** Cette variable s'adapte automatiquement au nom de ta session Windows sur n'importe quel PC, sans avoir à modifier le chemin.

4. Si un projet est déjà ouvert dans Visual Studio 2022 : dans l'**Explorateur de solutions**, fais un clic droit sur le projet > **Décharger le projet**, puis clic droit > **Recharger le projet**.

---

## 4. Étape 3 — Utilisation universelle dans `int main()`

Tu n'as **aucune modification structurelle** à faire sur tes codes existants et **aucune différence** entre un projet sans arguments et un projet avec arguments :
1. Ajoute `#include <InterfaceGUI.h>` en haut de ton fichier principal.
2. Appelle simplement **`GUI();`** au tout début de ton `main()`.

### Exemple 1 : Programme classique sans arguments (`Hello World`)

```cpp
#include <InterfaceGUI.h>
#include <iostream>

using namespace std;

int main()
{
    GUI();

    cout << "Hello World !" << endl;
    cout << "Interface graphique active." << endl;
    return 0;
}
```

### Exemple 2 : Programme avec arguments (`argc` / `argv`)

```cpp
#define _CRT_SECURE_NO_WARNINGS
#include "segmentation.h"
#include <InterfaceGUI.h>
#include <iostream>

using namespace std;

int main(int argc, char* argv[])
{
    GUI();

    char ligneCommande[500];
    int pos = 0;

    for (int i = 1; i < argc; i++)
    {
        for (int j = 0; argv[i][j] != '\0'; j++)
        {
            ligneCommande[pos++] = argv[i][j];
        }
        if (i < argc - 1) ligneCommande[pos++] = ' ';
    }
    ligneCommande[pos] = '\0';

    char** ListToken = new char* [pos + 1] {};

    int nbMots = segmenterChaine(ligneCommande, ListToken);
    afficherTokens(ListToken, nbMots);

    delete[] ListToken;
    return 0;
}
```

> 💡 **Option :** Le titre de la fenêtre reprend automatiquement le nom de ton projet (`.exe`). Si tu veux afficher un titre différent sur un projet précis, passe-le simplement entre parenthèses : `GUI("Mon Titre Personnalise");`.

### Utilisation de la fenêtre au quotidien
1. Lance ton projet avec **`F5`** (ou **Débogeur Windows local**).
2. Pour tester un programme nécessitant des arguments : tape tes arguments dans le champ **Arguments de lancement** en haut (ex. `Bonjour Les IR2`), puis appuie sur **Entrée** ou clique sur **Relancer**.
3. Clique sur **Copier** pour copier l'intégralité du texte affiché dans le presse-papiers.

---

## 5. Changer de poste informatique (portabilité OneDrive)

Comme `InterfaceGUI.h` est hébergé sur ton **OneDrive**, il est synchronisé sur toutes les machines sur lesquelles tu ouvres ta session :

1. Conserve une copie du fichier **`Directory.Build.props`** dans ton dossier OneDrive (`Cano`).
2. Lorsque tu t'installes sur un nouvel ordinateur, copie simplement `Directory.Build.props` dans `C:\Users\<ta_session>\source\repos\`.
3. Tous tes projets Visual Studio 2022 reconnaîtront immédiatement `#include <InterfaceGUI.h>` sans aucun réglage supplémentaire.

---

## 6. Dépannage rapide

| Problème | Cause probable | Solution |
|---|---|---|
| `Impossible d'ouvrir le fichier source "InterfaceGUI.h"` | Le projet était ouvert avant la création de `Directory.Build.props` ou le fichier s'appelle `.props.txt`. | Vérifie l'extension `.props`, puis fais clic droit sur le projet > **Décharger** > **Recharger le projet**. |
| Le texte ne s'affiche pas dans la fenêtre | Le programme utilise `printf` au lieu de `cout`, ou un saut de ligne manque à la fin. | `InterfaceGUI.h` capture le flux C++ `cout` : utilise `cout << ... << endl;`. |
| La fenêtre se ferme immédiatement après un clic sur **Relancer** | Tu as lancé le programme avec le débogueur Visual Studio (`F5`) qui surveille uniquement le premier processus. | Lance sans débogage (**`Ctrl + F5`**) pour tester le bouton **Relancer** en continu. |
| Caractères accentués mal affichés (`é`, `à`) | Encodage console vs encodage Windows ANSI (`1252`). | Évite les accents dans les `cout` ou enregistre le fichier `.cpp` en **Windows-1252**. |

---

## 7. Résumé — Ce qu'il faut retenir

| Élément | Rôle |
|---|---|
| **`InterfaceGUI.h`** | Bibliothèque maison unique stockée sur OneDrive qui gère la fenêtre sombre Windows, le bouton Copier, les arguments et la redirection de `cout`. |
| **`Directory.Build.props`** | Fichier placé dans `source\repos` qui déclare automatiquement ton dossier OneDrive dans Visual Studio 2022 sans droits admin. |
| **`GUI();`** | L'unique instruction à ajouter au début de `int main()` (avec ou sans `argc`/`argv`) pour activer l'interface graphique. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
