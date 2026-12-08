# Tutoriel : Étendre la partition `C:` d'une machine virtuelle Windows (VirtualBox)

> **Fiche pratique — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Objectif** — Récupérer les **40,00 Go d'espace non alloué** après l'agrandissement d'un disque virtuel dans **Oracle VirtualBox** (passé de **40 Gio à 80 Gio**), en débloquant l'option **Étendre le volume...** grisée à cause de la **partition de récupération** de **617 Mo**.

---

## Table des matières

1. [Prérequis et diagnostic](#1-prérequis-et-diagnostic)
2. [Étape 1 — Agrandir le disque dans VirtualBox (si pas encore fait)](#2-étape-1--agrandir-le-disque-dans-virtualbox-si-pas-encore-fait)
3. [Étape 2 — Supprimer la partition de récupération et étendre `C:` (PowerShell)](#3-étape-2--supprimer-la-partition-de-récupération-et-étendre-c-powershell)
4. [Étape 3 — (Optionnel) Recréer la partition de récupération](#4-étape-3--optionnel-recréer-la-partition-de-récupération)
5. [Dépannage rapide](#5-dépannage-rapide)

---

## 1. Prérequis et diagnostic

- **Compte administrateur local requis :** Tu dois être connecté avec un **compte administrateur local** sur la VM Windows *(les comptes utilisateurs standards d'un domaine Active Directory n'ont pas les droits pour modifier les partitions)*.
- **État de départ dans Gestion des disques (`diskmgmt.msc`) :**
  Sur le **Disque 0** (`79,98 Go`), on observe trois partitions suivies d'un espace libre :
  1. **100 Mo** — Partition du système EFI
  2. **`(C:)` — 39,28 Go NTFS** *(saturée, avec seulement quelques centaines de Mo libres)*
  3. **617 Mo** — Partition de récupération
  4. **40,00 Go — Non alloué**

> ⚠️ **Pourquoi « Étendre le volume... » est-il grisé ?**
> Windows ne peut étendre `(C:)` que si l'espace **Non alloué** se trouve **immédiatement à sa droite**. Ici, la **partition de récupération de 617 Mo** bloque l'extension : il faut donc la supprimer avant d'agrandir `(C:)`.

---

## 2. Étape 1 — Agrandir le disque dans VirtualBox (si pas encore fait)

*(Ignore cette étape si le **Disque 0** affiche déjà **`79,98 Go`** avec **`40,00 Go Non alloué`** dans Gestion des disques.)*

1. **Éteins complètement** la machine virtuelle (statut **Éteinte** dans VirtualBox, sans instantané actif).
2. Dans **Oracle VirtualBox**, ouvre **Fichier > Outils > Media** (`Ctrl + D`).
3. Dans l'onglet **Disques durs**, sélectionne le fichier disque de ta VM (`.vdi` ou `.vhd`).
4. En bas dans l'onglet **Attributs**, règle le curseur **Taille** sur **`80,00 Gio`** puis clique sur **Appliquer**.
5. Démarre la VM et ouvre une session avec ton **compte administrateur local**.

---

## 3. Étape 2 — Supprimer la partition de récupération et étendre `C:` (PowerShell)

1. Fais un clic droit sur le bouton **Démarrer** (`Win + X`) et ouvre **Terminal (administrateur)**.
2. Copie-colle l'intégralité du bloc suivant et appuie sur **Entrée** :

```powershell
# 1. Désactiver WinRE et supprimer la partition de récupération bloquante sur le Disque 0
reagentc /disable
Get-Partition -DiskNumber 0 | Where-Object Type -eq "Recovery" | Remove-Partition -Confirm:$false

# 2. Étendre la partition C: sur tout l'espace désormais disponible
Update-HostStorageCache
$tailleMax = (Get-PartitionSupportedSize -DriveLetter C).SizeMax
Resize-Partition -DriveLetter C -Size $tailleMax

# 3. Vérifier le résultat
Get-Volume -DriveLetter C
```

3. **Vérification :** Le tableau affiché par `Get-Volume -DriveLetter C` (ainsi que **Ce PC** et **Gestion des disques**) indique désormais une colonne **`Size`** d'environ **79,88 GB** avec plus de **40 GB** libres dans **`SizeRemaining`**.

---

## 4. Étape 3 — (Optionnel) Recréer la partition de récupération

Si tu souhaites conserver une partition de récupération dédiée en fin de disque plutôt que de laisser WinRE sur `C:`, utilise ce bloc à la place de celui de l'Étape 2 (il réserve **800 Mo** à la fin du disque) :

```powershell
# 1. Supprimer l'ancienne partition de récupération
reagentc /disable
Get-Partition -DiskNumber 0 | Where-Object Type -eq "Recovery" | Remove-Partition -Confirm:$false

# 2. Étendre C: en laissant 800 Mo libres à la fin
Update-HostStorageCache
$tailleMax = (Get-PartitionSupportedSize -DriveLetter C).SizeMax
Resize-Partition -DriveLetter C -Size ($tailleMax - 800MB)

# 3. Recréer la partition de récupération GPT et réactiver WinRE
$rec = New-Partition -DiskNumber 0 -UseMaximumSize -GptType "{de94bba4-06d1-4d40-a16a-bfd50179d6ac}"
Format-Volume -Partition $rec -FileSystem NTFS -NewFileSystemLabel "Recovery" -Confirm:$false
reagentc /enable
Get-Volume -DriveLetter C
```

---

## 5. Dépannage rapide

| Problème | Cause probable | Solution |
|---|---|---|
| Erreur `Resize-Partition : Size Not Supported` | La partition de récupération de **617 Mo** est toujours présente à droite de `(C:)`. | Vérifie que la commande `Remove-Partition` s'est bien exécutée en tant qu'administrateur sur le **Disque 0**. |
| **Étendre le volume...** reste grisé dans Gestion des disques | La fenêtre **Gestion des disques** n'a pas été actualisée après la suppression de la partition. | Appuie sur `F5` dans **Gestion des disques** ou vérifie directement dans **Ce PC** (`Win + E`). |
| Le curseur **Taille** est grisé dans VirtualBox | La VM n'est pas **Éteinte** ou possède un instantané (*Snapshot*). | Éteins complètement la VM et supprime ses instantanés dans VirtualBox. |
| Accès refusé dans le terminal | Tu es connecté avec un compte élève du domaine sans droits admin. | Déconnecte-toi et ouvre une session sur ton **compte administrateur local**. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
