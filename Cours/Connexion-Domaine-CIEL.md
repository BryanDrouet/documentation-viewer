# Tutoriel : Rejoindre le domaine Active Directory (`btsciel.lab`)

> **Fiche pratique — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Objectif** — Connecter un poste **Windows 11 (Pro ou Éducation)** au domaine `btsciel.lab` (`192.168.200.170`) pour accéder au partage réseau `S:` et aux logiciels déployés automatiquement, tout en conservant son compte local Windows.

---

## Table des matières

1. [Prérequis](#1-prérequis)
2. [Étape 1 — Configurer le DNS et joindre le domaine](#2-étape-1--configurer-le-dns-et-joindre-le-domaine)
3. [Étape 2 — Première connexion sur le domaine](#3-étape-2--première-connexion-sur-le-domaine)
4. [Étape 3 — Vérifier l'environnement automatisé](#4-étape-3--vérifier-lenvironnement-automatisé)
5. [Étape 4 — Revenir sur son compte local Windows](#5-étape-4--revenir-sur-son-compte-local-windows)
6. [Étape 5 — Quitter le domaine (fin de TP)](#6-étape-5--quitter-le-domaine-fin-de-tp)
7. [Optionnel (VM VirtualBox) — Étendre la partition `C:` de Windows 11](#7-optionnel-vm-virtualbox--étendre-la-partition-c-de-windows-11)
8. [Dépannage rapide](#8-dépannage-rapide)

---

## 1. Prérequis

- **Système :** Windows 11 **Professionnel**, **Éducation** ou **Entreprise** *(l'édition Famille n'est pas compatible)*.
- **Compte local administrateur :** Les commandes de configuration réseau, de jonction au domaine et de gestion des disques doivent être exécutées depuis **ton compte local administrateur** *(les comptes élèves du domaine sont des utilisateurs standards sans droits administrateur sur le poste)*.
- **Réseau :** Être connecté au **même réseau** (Wi-Fi ou Ethernet de la salle) que le serveur `192.168.200.170`.
- **Identifiants :**
  - Compte élève : `prenomNom@btsciel.lab` (ex. `acanto@btsciel.lab`, `nmorande@btsciel.lab`, `ametteau@btsciel.lab`).
  - Mot de passe temporaire : `Stgab85290!`.
  - Compte admin domaine (saisi par le responsable du serveur lors de la jonction) : `BTSCIEL\Administrateur`.

---

## 2. Étape 1 — Configurer le DNS et joindre le domaine

1. Depuis ton **compte local administrateur**, fais un clic droit sur le bouton **Démarrer** (`Win + X`) et ouvre **Terminal (administrateur)**.
2. Copie-colle et exécute ce bloc :

```powershell
# 1. Pointer le DNS de la carte active vers le serveur du labo
$nic = Get-NetAdapter | Where-Object Status -eq "Up" | Select-Object -First 1
Set-DnsClientServerAddress -InterfaceIndex $nic.InterfaceIndex -ServerAddresses ("192.168.200.170", "1.1.1.1")
ipconfig /flushdns

# 2. Joindre le domaine btsciel.lab et redémarrer
Add-Computer -DomainName "btsciel.lab" -Credential "BTSCIEL\Administrateur" -Restart -Force
```

3. Lorsqu'une fenêtre d'authentification s'ouvre, demande à l'administrateur du serveur d'entrer le mot de passe de **`BTSCIEL\Administrateur`**.
4. Le PC **redémarre automatiquement**.

---

## 3. Étape 2 — Première connexion sur le domaine

1. Sur l'écran de connexion Windows, clique en bas à gauche sur **Autre utilisateur**.
2. Vérifie que la ligne sous les champs indique bien **`Se connecter à : BTSCIEL`**.
3. Entre ton identifiant (`prenomNom@btsciel.lab`, ex. `acanto@btsciel.lab`) et le mot de passe temporaire **`Stgab85290!`**.
4. Windows te demande immédiatement de **changer ton mot de passe** : clique sur **OK**, définis un nouveau mot de passe personnel (minimum 7 caractères avec majuscule, minuscule et chiffre/symbole) et valide.

---

## 4. Étape 3 — Vérifier l'environnement automatisé

Une fois arrivé sur le bureau, patiente **quelques minutes** que les stratégies (GPO) s'appliquent :

- **Lecteur réseau (`S:`) :** Ouvre l'Explorateur (`Win + E`) > **Ce PC** — le lecteur **`Partage (\\partages.bryan.fr) (S:)`** apparaît automatiquement sous *Emplacements réseau*.
- **Logiciels (`Apps`) :** Un dossier **`Apps`** se crée sur le **Bureau** et dans le **menu Démarrer** avec les outils installés ou mis à jour en arrière-plan (*Wireshark*, *Cisco Packet Tracer*, *VS Code*, *Visual Studio 2022*, *Git*, *MIB Browser*, *Chrome*, *Edge*, *Opera*, *Firefox*, *Brave*, *Teams*, *Word*, *Excel*, *OneDrive*, *Paint.net*, *Wampserver*).

---

## 5. Étape 4 — Revenir sur son compte local Windows

Rejoindre le domaine **ne supprime pas** ton compte local ni tes fichiers personnels. Pour rebasculer dessus :

1. Verrouille ta session (`Win + L`) ou clique sur **Se déconnecter**.
2. Clique en bas à gauche sur **Autre utilisateur**.
3. Dans **Nom d'utilisateur**, tape **`.\`** suivi du nom de ton compte local :
   ```text
   .\TonNomUtilisateurLocal
   ```
   *(Exemple : si ton dossier dans `C:\Users\` s'appelle `BTS CIEL`, tape **`.\BTS CIEL`** — la mention sous les champs passe sur `Se connecter à : NOM-DE-TON-PC`).*
4. Saisis ton mot de passe local habituel.

---

## 6. Étape 5 — Quitter le domaine (fin de TP)

Pour remettre ton PC dans son état d'origine, connecte-toi obligatoirement sur ton **compte local administrateur** (`.\TonNomUtilisateurLocal`), ouvre un **Terminal (administrateur)** (`Win + X`) et exécute :

```powershell
# 1. Remettre le DNS en automatique (DHCP)
$nic = Get-NetAdapter | Where-Object Status -eq "Up" | Select-Object -First 1
Set-DnsClientServerAddress -InterfaceIndex $nic.InterfaceIndex -ResetServerAddresses
ipconfig /flushdns

# 2. Quitter le domaine et redémarrer
Remove-Computer -UnjoinDomainCredential "BTSCIEL\Administrateur" -PassThru -Verbose -Restart -Force
```

*(Si le serveur n'est plus en ligne, clique sur **Annuler** dans la fenêtre d'identifiants pour forcer la sortie hors ligne.)*

---

## 7. Optionnel (VM VirtualBox) — Étendre la partition `C:` de Windows 11

> ⚠️ **Important — Compte local administrateur requis :** Les comptes élèves du domaine (`acanto@btsciel.lab`, `nmorande@btsciel.lab`, etc.) ne disposent **pas** des droits administrateur sur la machine. Avant d'effectuer cette manipulation, **déconnecte-toi du domaine** et ouvre une session sur ton **compte local administrateur** (`.\TonNomUtilisateurLocal`, voir [Étape 4](#5-étape-4--revenir-sur-son-compte-local-windows)).

Lorsqu'on agrandit un disque virtuel dans **Oracle VirtualBox** (par exemple de **40 Go à 80 Go**), VirtualBox augmente la taille du fichier `.vdi`, mais Windows conserve sa partition `C:` d'origine (~39,2 Go) et laisse les nouveaux gigaoctets en **espace non alloué**.

### 7.1 Augmenter la taille du disque virtuel dans VirtualBox

*(Ignore cette sous-étape si ton disque affiche déjà 80 Go dans VirtualBox > Configuration > Stockage.)*

1. **Éteins complètement** la machine virtuelle Windows 11 (pas en veille ni enregistrée) et supprime ses éventuels instantanés (*Snapshots*).
2. Dans **Oracle VirtualBox**, ouvre le menu **Fichier > Outils > Gestionnaire de médias virtuels** (`Ctrl + D`).
3. Sélectionne le disque de la VM (`Windows 11-disk001.vdi`), règle le curseur **Taille** sur **`80,00 Go`** en bas, clique sur **Appliquer**, puis démarre la VM et connecte-toi sur ton **compte local administrateur**.

### 7.2 Supprimer la partition de récupération bloquante et étendre `C:`

Sur Windows 11, une **partition de récupération** (environ 600 Mo) se trouve juste à droite de `(C:)`, ce qui empêche Windows d'étendre `C:` vers l'espace non alloué situé tout à droite.

1. Sur ton **compte local administrateur**, ouvre un **Terminal (administrateur)** (`Win + X`).
2. Désactive temporairement la récupération Windows et liste les partitions du disque principal :
   ```cmd
   reagentc /disable
   diskpart
   select disk 0
   list partition
   ```
3. Repère le numéro de la partition de type **`Récupération`** (environ `617 M`, située juste après la partition principale `39 G`), puis supprime-la *(en remplaçant `4` par son numéro si différent)* :
   ```text
   select partition 4
   delete partition override
   exit
   ```
4. Toujours dans le même terminal PowerShell, étends directement la partition **`C:`** sur tout l'espace désormais disponible :
   ```powershell
   Update-HostStorageCache
   $tailleMax = (Get-PartitionSupportedSize -DriveLetter C).SizeMax
   Resize-Partition -DriveLetter C -Size $tailleMax
   Get-Volume -DriveLetter C
   ```
5. **Vérification :** `Get-Volume -DriveLetter C` (ainsi que **Ce PC**) affiche désormais une capacité totale d'environ **80,6 Go** avec plus de **41 Go libres**.

---

## 8. Dépannage rapide

| Problème | Solution |
|---|---|
| *« Impossible de contacter un contrôleur de domaine »* | Vérifie que tu es sur le même réseau que le serveur et teste `Test-Connection 192.168.200.170`. |
| *« Aucun serveur d'accès disponible »* à la connexion | Attends 15 secondes que le réseau s'initialise ou vérifie que l'heure du PC est synchronisée (écart max : 5 min). |
| Le lecteur **`S:`** n'apparaît pas dans **Ce PC** | Ouvre un terminal standard, lance `gpupdate /force`, puis ferme et rouvre la session. |
| Le dossier **`Apps`** est encore vide | Patiente quelques minutes (installation Winget en cours) puis appuie sur `F5` sur le Bureau. |
| Manque d'espace disque sur `C:` d'une VM | Connecte-toi sur ton **compte local administrateur** et suis la section **7 (Optionnel)**. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
