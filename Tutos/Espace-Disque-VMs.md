# Tutoriel : Étendre la partition `C:` d'une machine virtuelle Windows (VirtualBox)

> **Fiche pratique — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Objectif** — Récupérer les **40,00 Go d'espace non alloué** après l'agrandissement d'un disque virtuel dans **Oracle VirtualBox** (passé de **40 Gio à 80 Gio**), en débloquant l'option **Étendre le volume...** grisée à cause de la **partition de récupération** de **617 Mo**.

---

## Table des matières

1. [Prérequis et diagnostic](#1-prérequis-et-diagnostic)
2. [Étape 1 — Vérifier la taille du disque dans VirtualBox (si pas encore fait)](#2-étape-1--vérifier-la-taille-du-disque-dans-virtualbox-si-pas-encore-fait)
3. [Étape 2 — Supprimer la partition de récupération bloquante (`diskpart`)](#3-étape-2--supprimer-la-partition-de-récupération-bloquante-diskpart)
4. [Étape 3 — Étendre la partition `C:` sur les 40 Go libres (PowerShell)](#4-étape-3--étendre-la-partition-c-sur-les-40-go-libres-powershell)
5. [Étape 4 — (Optionnel) Recréer la partition de récupération](#5-étape-4--optionnel-recréer-la-partition-de-récupération)
6. [Dépannage rapide](#6-dépannage-rapide)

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
> Windows ne peut étendre `(C:)` que si l'espace **Non alloué** se trouve **immédiatement à sa droite**. Ici, la **partition de récupération de 617 Mo** bloque l'extension : il faut donc la supprimer temporairement avant d'agrandir `(C:)`.

---

## 2. Étape 1 — Vérifier la taille du disque dans VirtualBox (si pas encore fait)

*(Ignore cette étape si le **Disque 0** affiche déjà **`79,98 Go`** avec **`40,00 Go Non alloué`** dans Gestion des disques.)*

1. **Éteins complètement** la machine virtuelle (statut **Éteinte** dans VirtualBox, sans instantané actif).
2. Dans **Oracle VirtualBox**, ouvre **Fichier > Outils > Media** (`Ctrl + D`).
3. Dans l'onglet **Disques durs**, sélectionne le fichier disque de ta VM (`.vdi` ou `.vhd`).
4. En bas dans l'onglet **Attributs**, règle le curseur **Taille** sur **`80,00 Gio`** puis clique sur **Appliquer**.
5. Démarre la VM et ouvre une session avec ton **compte administrateur local**.

---

## 3. Étape 2 — Supprimer la partition de récupération bloquante (`diskpart`)

1. Fais un clic droit sur le bouton **Démarrer** (`Win + X`) et ouvre **Terminal (administrateur)**.
2. Désactive l'environnement de récupération Windows puis entre dans `diskpart` pour afficher les partitions du **Disque 0** :
   ```cmd
   reagentc /disable
   diskpart
   select disk 0
   list partition
   ```
3. Repère dans le tableau la partition de type **`Récupération`** d'une taille de **`617 M`** (située juste après la partition principale `39 G` — généralement la **Partition 4**).
4. **Toujours dans l'invite `DISKPART>`**, exécute ces trois commandes pour la supprimer et **quitter `diskpart`** *(remplace `4` par son numéro exact si différent)* :
   ```text
   select partition 4
   delete partition override
   exit
   ```
   - **Vérification :** DiskPart affiche *« DiskPart a correctement supprimé la partition sélectionnée »*, puis l'invite redevient `PS C:\Users\...>` après `exit`.

> ⚠️ **Attention :** Ne colle **pas** les commandes de l'Étape 3 tant que l'invite affiche `DISKPART>`. Assure-toi d'avoir bien tapé `exit` pour revenir sous PowerShell (`PS C:\...>`).

---

## 4. Étape 3 — Étendre la partition `C:` sur les 40 Go libres (PowerShell)

Une fois revenu sur l'invite PowerShell (`PS C:\Users\...>`), copie-colle ce bloc pour absorber les **40,00 Go** dans `(C:)` :

```powershell
Update-HostStorageCache
$tailleMax = (Get-PartitionSupportedSize -DriveLetter C).SizeMax
Resize-Partition -DriveLetter C -Size $tailleMax
Get-Volume -DriveLetter C
```

- **Vérification :** `Get-Volume -DriveLetter C` (ainsi que **Ce PC** et **Gestion des disques**) affiche désormais une colonne **`Size`** d'environ **79,88 GB** avec plus de **40 GB** disponibles dans **`SizeRemaining`**.

*(Note : si tu préfères utiliser l'interface graphique après l'Étape 2, actualise **Gestion des disques** avec `F5` : l'option **Étendre le volume...** sur `(C:)` est désormais dégrisée.)*

---

## 5. Étape 4 — (Optionnel) Recréer la partition de récupération

Si tu souhaites conserver une partition de récupération dédiée en fin de disque plutôt que de laisser WinRE sur `C:`, remplace le bloc PowerShell de l'Étape 3 par celui-ci (pour réserver **800 Mo**), puis recrée la partition :

```powershell
# 1. Étendre C: en laissant 800 Mo libres à la fin
Update-HostStorageCache
$tailleMax = (Get-PartitionSupportedSize -DriveLetter C).SizeMax
Resize-Partition -DriveLetter C -Size ($tailleMax - 800MB)

# 2. Recréer la partition de récupération GPT et réactiver WinRE
$rec = New-Partition -DiskNumber 0 -UseMaximumSize -GptType "{de94bba4-06d1-4d40-a16a-bfd50179d6ac}"
Format-Volume -Partition $rec -FileSystem NTFS -NewFileSystemLabel "Recovery" -Confirm:$false
reagentc /enable
```

---

## 6. Dépannage rapide

| Problème | Cause probable | Solution |
|---|---|---|
| DiskPart affiche la liste de ses commandes (`ACTIVE`, `ADD`, `ASSIGN`...) en boucle | Tu as collé des commandes PowerShell (`Update-HostStorageCache`, `Resize-Partition`...) alors que l'invite était encore sur `DISKPART>`. | Tape `exit` pour quitter DiskPart et revenir sur `PS C:\...>`, puis relance le bloc PowerShell de l'**Étape 3**. |
| **Étendre le volume...** reste grisé sur `(C:)` | La partition de récupération de **617 Mo** est toujours présente à droite de `(C:)`. | Exécute l'**Étape 2** avec `delete partition override` dans `diskpart`. |
| Erreur `list : Le terme « list » n'est pas reconnu` | Tu as saisi `list partition` dans PowerShell sans avoir lancé `diskpart`. | Tape d'abord `diskpart`, puis `select disk 0` et `list partition`. |
| Le curseur **Taille** est grisé dans VirtualBox | La VM n'est pas **Éteinte** ou possède un instantané (*Snapshot*). | Éteins complètement la VM et supprime ses instantanés dans VirtualBox. |
| Accès refusé dans le terminal | Tu es connecté avec un compte élève du domaine sans droits admin. | Déconnecte-toi et ouvre une session sur ton **compte administrateur local**. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
