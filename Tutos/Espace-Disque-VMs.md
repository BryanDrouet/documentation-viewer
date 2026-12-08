# Tutoriel : Augmenter l'espace disque d'une machine virtuelle (VirtualBox & Windows)

> **Fiche pratique — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Objectif** — Agrandir le stockage d'une machine virtuelle **Windows (10, 11 ou Server)** sous **Oracle VirtualBox** (par exemple passer de **40 Gio à 80 Gio**) et étendre la partition système (`C:`) afin que Windows intègre les **40 Gio supplémentaires**.

---

## Table des matières

1. [Prérequis](#1-prérequis)
2. [Étape 1 — Agrandir le disque virtuel dans VirtualBox](#2-étape-1--agrandir-le-disque-virtuel-dans-virtualbox)
3. [Étape 2 — Étendre la partition `C:` sous Windows (cas standard)](#3-étape-2--étendre-la-partition-c-sous-windows-cas-standard)
4. [Étape 3 — Débloquer l'extension si une partition de récupération gêne](#4-étape-3--débloquer-lextension-si-une-partition-de-récupération-gêne)
5. [Alternative — Ajouter un second disque virtuel (`D:`)](#5-alternative--ajouter-un-second-disque-virtuel-d)
6. [Dépannage rapide](#6-dépannage-rapide)

---

## 1. Prérequis

- **État de la VM :** La machine virtuelle doit être **complètement éteinte** (statut **Éteinte** dans VirtualBox — ni *En fonction*, ni *En pause*, ni *Sauvegardée*).
- **Instantanés :** La VM ne doit comporter **aucun instantané** actif, sinon VirtualBox bloque le redimensionnement du disque.
- **Format du disque :** Le disque virtuel doit être dynamiquement alloué (`.vdi` ou `.vhd`).
- **Droits Windows :** Tu dois ouvrir une session avec un **compte administrateur local** sur la VM *(les comptes utilisateurs standards d'un domaine Active Directory ne disposent pas des droits nécessaires pour modifier les partitions)*.

---

## 2. Étape 1 — Agrandir le disque virtuel dans VirtualBox

*(Ignore cette étape si le disque affiche déjà `80,00 Gio` dans **Configuration > Stockage**.)*

1. Vérifie que la VM est **Éteinte**, puis dans **Oracle VirtualBox**, ouvre le menu **Fichier > Outils > Media** (`Ctrl + D`).
2. Dans l'onglet **Disques durs**, sélectionne le fichier disque de ta machine virtuelle (`.vdi` ou `.vhd`, qui affiche initialement environ `40,00 Gio`).
3. En bas de la fenêtre, dans l'onglet **Attributs**, règle le curseur **Taille** (ou saisis directement **`80,00 Gio`** dans la case à droite) puis clique sur **Appliquer**.
4. Démarre la machine virtuelle et connecte-toi avec un **compte administrateur local**.

---

## 3. Étape 2 — Étendre la partition `C:` sous Windows (cas standard)

Agrandir le disque dans VirtualBox ajoute **40,00 Go d'espace non alloué** à la fin du disque virtuel, mais Windows conserve les **~39,2 Go** initiaux de `C:` tant que le volume n'est pas étendu.

1. Fais un clic droit sur le bouton **Démarrer** (`Win + X`) et ouvre **Gestion des disques** (`diskmgmt.msc`).
2. Repère la ligne du **Disque 0** :
   - Si le bloc noir **40,00 Go Non alloué** se trouve **directement à droite** de la partition **`(C:)`**, fais un clic droit sur **`(C:)`** > **Étendre le volume...**.
   - Clique sur **Suivant** > **Suivant** > **Terminer**.
3. **Vérification :** Ouvre **Ce PC** (`Win + E`) — le **Disque local (`C:`)** affiche immédiatement sa nouvelle capacité totale d'environ **80 Go**.

> ⚠️ **Si l'option « Étendre le volume... » est grisée :** Une **partition de récupération** (quelques centaines de Mo) se trouve entre `(C:)` et les `40,00 Go Non alloué`. Passe directement à l'**Étape 3** ci-dessous.

---

## 4. Étape 3 — Débloquer l'extension si une partition de récupération gêne

Sous Windows 10 et Windows 11, une partition de récupération placée juste après `C:` empêche d'absorber les **40 Go non alloués** situés à droite. Il faut la supprimer temporairement via `diskpart`, étendre `C:`, puis la recréer si souhaité.

1. Ouvre un **Terminal (administrateur)** (`Win + X`).
2. Désactive l'environnement de récupération Windows et affiche les partitions du disque principal *(vérifie dans Gestion des disques que `(C:)` est bien sur le **Disque 0**)* :
   ```cmd
   reagentc /disable
   diskpart
   select disk 0
   list partition
   ```
3. Repère le numéro `X` de la partition de type **`Récupération`** située juste après la partition principale (`C:` de `39 G`), puis supprime-la *(en remplaçant `X` par son numéro exact)* :
   ```text
   select partition X
   delete partition override
   exit
   ```
4. Toujours dans le même terminal PowerShell, étends la partition **`C:`** sur la totalité des **40 Go** libérés *(ou remplace `$tailleMax` par `($tailleMax - 800MB)` si tu veux conserver 800 Mo en fin de disque pour recréer la partition de récupération)* :
   ```powershell
   Update-HostStorageCache
   $tailleMax = (Get-PartitionSupportedSize -DriveLetter C).SizeMax
   Resize-Partition -DriveLetter C -Size $tailleMax
   Get-Volume -DriveLetter C
   ```
5. *(Optionnel — recréer proprement la partition de récupération GPT si tu as laissé 800 Mo)* :
   ```powershell
   $rec = New-Partition -DiskNumber 0 -UseMaximumSize -GptType "{de94bba4-06d1-4d40-a16a-bfd50179d6ac}"
   Format-Volume -Partition $rec -FileSystem NTFS -NewFileSystemLabel "Recovery" -Confirm:$false
   reagentc /enable
   ```
6. **Vérification :** `Get-Volume -DriveLetter C` (ainsi que **Ce PC**) affiche désormais une capacité totale d'environ **80 Go** (avec les 40 Go supplémentaires disponibles).

---

## 5. Alternative — Ajouter un second disque virtuel (`D:`)

Si tu préfères laisser `C:` à 40 Go et ajouter un second disque dédié de **40 Gio** (`D:`) pour stocker des logiciels, des ISO ou des machines virtuelles imbriquées :

1. VM **Éteinte**, sélectionne ta VM et ouvre **Machine > Configuration...** (`Ctrl + S`) > **Stockage**.
2. Sélectionne **Contrôleur : SATA**, clique sur l'icône **Ajouter un disque dur** (à droite de la ligne du contrôleur) > **Créer**, suis l'assistant en choisissant le format **VDI (Dynamiquement alloué)** et la taille **`40,00 Gio`**, sélectionne le disque créé puis clique sur **Choisir** et **OK**.
3. Démarre Windows et ouvre **Gestion des disques** (`diskmgmt.msc`).
4. Dans la fenêtre **Initialiser le disque** qui s'ouvre automatiquement, laisse **Partition GPT** cochée et clique sur **OK**.
5. Fais un clic droit sur la zone **40,00 Go Non alloué** du nouveau disque (**Disque 1**) > **Nouveau volume simple...** > **Suivant** jusqu'à **Terminer**.

---

## 6. Dépannage rapide

| Problème | Cause probable | Solution |
|---|---|---|
| Le curseur **Taille** est grisé dans VirtualBox | La VM n'est pas **Éteinte**, possède des instantanés, ou le disque est de taille fixe. | Éteins complètement la VM et supprime ses instantanés avant de redimensionner dans **Fichier > Outils > Media**. |
| **Étendre le volume...** est grisé dans Windows | Une partition de récupération sépare `(C:)` des `40,00 Go Non alloué`. | Suis l'**Étape 3** pour supprimer temporairement la partition de récupération avec `diskpart`. |
| Erreur `list : Le terme « list » n'est pas reconnu` | La commande `diskpart` a déjà été quittée (`exit`) et tu es revenu dans PowerShell. | Relance `diskpart` avant de taper `select disk 0` et `list partition`. |
| Le disque apparaît en **Inconnu / Non initialisé** | Il s'agit d'un second disque virtuel fraîchement ajouté (`Disque 1`). | Fais un clic droit dessus > **Initialiser le disque** (GPT), puis crée un **Nouveau volume simple**. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
