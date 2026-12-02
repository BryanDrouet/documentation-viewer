# Intégration d'un poste client à un domaine Active Directory (`btsciel.lab`)

> **Cours supplémentaire de 1ère année — BTS CIEL-IR**
> Mis à jour : décembre 2026

> 💡 **Contexte du TP** — Ce guide accompagne la mise en réseau de postes clients **Windows 11** sur l'infrastructure Active Directory du laboratoire (`btsciel.lab`). Il détaille la configuration réseau et DNS, la jonction au domaine, l'automatisation de l'environnement utilisateur par GPO (lecteurs réseau et déploiement logiciel), ainsi que la cohabitation avec un compte local Windows.

---

## Table des matières

1. [Introduction — Pourquoi intégrer un poste à un domaine ?](#1-introduction--pourquoi-intégrer-un-poste-à-un-domaine-)
2. [Architecture réseau du laboratoire](#2-architecture-réseau-du-laboratoire)
3. [Prérequis et vérification de l'environnement](#3-prérequis-et-vérification-de-lenvironnement)
4. [Étape 1 — Configuration DNS et résolution de noms](#4-étape-1--configuration-dns-et-résolution-de-noms)
5. [Étape 2 — Jonction du poste client au domaine](#5-étape-2--jonction-du-poste-client-au-domaine)
6. [Étape 3 — Première connexion et ouverture de session domaine](#6-étape-3--première-connexion-et-ouverture-de-session-domaine)
7. [Étape 4 — Environnement automatisé par GPO](#7-étape-4--environnement-automatisé-par-gpo)
8. [Étape 5 — Basculer entre compte domaine et compte local](#8-étape-5--basculer-entre-compte-domaine-et-compte-local)
9. [Étape 6 — Quitter le domaine et restaurer le poste](#9-étape-6--quitter-le-domaine-et-restaurer-le-poste)
10. [Dépannage des erreurs courantes](#10-dépannage-des-erreurs-courantes)
11. [Ressources et pour aller plus loin](#11-ressources-et-pour-aller-plus-loin)

---

## 1. Introduction — Pourquoi intégrer un poste à un domaine ?

### 1.1 Poste autonome (Workgroup) vs Poste membre d'un domaine

Par défaut, un ordinateur personnel sous Windows fonctionne en mode **groupe de travail** (*Workgroup*). Dans ce mode, chaque machine est totalement indépendante : les comptes utilisateurs, les mots de passe, les droits d'accès et les logiciels sont stockés et gérés localement sur le disque dur de chaque ordinateur. Si un étudiant change de poste dans une salle de cours, il ne retrouve ni son compte, ni ses fichiers, ni ses outils de travail.

À l'inverse, lorsqu'un poste est intégré à un **domaine Active Directory (AD)**, la gestion des identités et des ressources est centralisée sur un ou plusieurs serveurs appelés **contrôleurs de domaine** (*Domain Controllers*, ou DC). L'authentification n'est plus vérifiée par le PC local, mais par le serveur via le protocole **Kerberos**.

### 1.2 Ce que la jonction au domaine apporte concrètement

Dans le cadre de l'infrastructure **`btsciel.lab`**, joindre un poste client Windows 11 au domaine déclenche automatiquement plusieurs mécanismes d'administration centralisée :

* **Authentification centralisée :** chaque élève se connecte avec son propre identifiant de domaine (ex. `acanto@btsciel.lab`) depuis n'importe quel poste raccordé au réseau de la salle.
* **Mappage automatique des lecteurs réseau :** dès l'ouverture de session, le lecteur partagé **`S:`** (`\\partages.bryan.fr\Partage`) est monté automatiquement sans commande manuelle.
* **Déploiement silencieux des logiciels :** au démarrage de la machine, les outils nécessaires aux travaux pratiques (VS Code, Wireshark, Git, MIB Browser) s'installent automatiquement en arrière-plan via **Winget** et sont regroupés dans un dossier **`Apps`**.
* **Cloisonnement des droits :** les répertoires sensibles d'administration (comme le partage `Deploy`) restent strictement verrouillés aux seuls membres du groupe `Admins du domaine`.

> 📚 Source : *Microsoft Learn — Joindre un ordinateur à un domaine*, [learn.microsoft.com/fr-fr/windows-server/identity/ad-ds](https://learn.microsoft.com/fr-fr/windows-server/identity/ad-ds/get-started/virtual-dc/active-directory-domain-services-overview)

---

## 2. Architecture réseau du laboratoire

### 2.1 Topologie multi-réseau du serveur

Le contrôleur de domaine **`WinSrv2025-Bts-Ciel`** (Windows Server 2025) est configuré avec plusieurs interfaces réseau afin d'isoler les services internes tout en restant joignable depuis les postes physiques de la salle de classe :

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Réseau physique de la salle (Ponté)                  │
│                           192.168.200.0/24                              │
│                                                                         │
│   ┌───────────────────────────┐       ┌─────────────────────────────┐   │
│   │  Poste Élève (Windows 11) │       │  Serveur AD / DNS / SMB     │   │
│   │  IP : DHCP salle          │◀────▶│  WinSrv2025-Bts-Ciel        │   │
│   │  DNS : 192.168.200.170    │       │  IP Pontée : 192.168.200.170│   │
│   └───────────────────────────┘       │  IP LAN :    192.168.10.1   │   │
│                                       │  IP NAT :    10.0.2.15      │   │
│                                       └──────────────┬──────────────┘   │
└──────────────────────────────────────────────────────┼──────────────────┘
                                                       │
                                      ┌────────────────▼────────────────┐
                                      │   Réseau virtuel lan-btsciel    │
                                      │         192.168.10.0/24         │
                                      │  (VM Windows 11 + DHCP interne) │
                                      └─────────────────────────────────┘
```

### 2.2 Paramètres clés de l'infrastructure

| Paramètre | Valeur dans le laboratoire | Rôle |
|---|---|---|
| **Nom DNS du domaine** | `btsciel.lab` | Nom complet de la forêt et du domaine AD |
| **Nom NetBIOS du domaine** | `BTSCIEL` | Préfixe court utilisé pour les comptes (`BTSCIEL\utilisateur`) |
| **Contrôleur de domaine** | `WinSrv2025-Bts-Ciel.btsciel.lab` | Héberge AD DS, DNS et les partages SMB |
| **IP serveur (réseau salle)** | `192.168.200.170` | Adresse IP à renseigner comme serveur DNS sur les PC élèves |
| **Partage utilisateurs (`S:`)** | `\\partages.bryan.fr\Partage` | Espace commun accessible en lecture/écriture aux élèves |
| **Partage déploiement (`W:`)** | `\\WinSrv2025-Bts-Ciel.btsciel.lab\Deploy` | Réservé aux administrateurs du domaine et au compte `SYSTEM` |

> ⚠️ **Point d'attention DHCP :** Le serveur DHCP du contrôleur de domaine est verrouillé exclusivement sur l'interface interne `192.168.10.1`. Les postes physiques de la salle conservent donc leur adresse IP attribuée par le routeur/DHCP de l'établissement ; seul leur **serveur DNS** est modifié.

---

## 3. Prérequis et vérification de l'environnement

Avant de lancer la jonction au domaine sur un poste élève, trois conditions doivent être réunies :

### 3.1 Édition de Windows requise

L'intégration à un domaine Active Directory nécessite **Windows 11 Professionnel**, **Éducation** ou **Entreprise**. L'édition *Windows 11 Famille (Home)* ne dispose pas du client de jonction de domaine.

Pour vérifier l'édition installée depuis PowerShell :

```powershell
Get-ComputerInfo | Select-Object WindowsProductName, WindowsVersion, OsHardwareAbstractionLayer
```

### 3.2 Connectivité réseau avec le serveur

Le PC élève doit être connecté sur le **même réseau physique** (Ethernet ou Wi-Fi de la salle) que la carte pontée du serveur (`192.168.200.170`). Vérifie que le serveur répond au ping et que les ports Active Directory essentiels sont joignables :

```powershell
# Tester la connectivité IP vers le contrôleur de domaine
Test-Connection -ComputerName 192.168.200.170 -Count 2

# Vérifier l'accessibilité des ports DNS (53), Kerberos (88), LDAP (389) et SMB (445)
53, 88, 389, 445 | ForEach-Object {
    Test-NetConnection -ComputerName 192.168.200.170 -Port $_ | Select-Object ComputerName, RemotePort, TcpTestSucceeded
}
```

### 3.3 Identifiants nécessaires

* **Pour joindre la machine au domaine :** le compte d'administration du domaine (`BTSCIEL\Administrateur`) saisi par le responsable du serveur lors de l'opération.
* **Pour ouvrir une session élève :** un compte Active Directory préalablement créé (exemple : `acanto@btsciel.lab`, `nmorande@btsciel.lab`, `ametteau@btsciel.lab`) avec le mot de passe initial temporaire **`Stgab85290!`**.

---

## 4. Étape 1 — Configuration DNS et résolution de noms

### 4.1 Pourquoi modifier le serveur DNS est obligatoire ?

Active Directory repose intégralement sur le **DNS** pour localiser les contrôleurs de domaine. Lorsqu'un poste Windows cherche à rejoindre `btsciel.lab`, il n'utilise pas une adresse IP en dur : il interroge son serveur DNS pour obtenir les enregistrements de service **SRV** (notamment `_ldap._tcp.dc._msdcs.btsciel.lab` et `_kerberos._tcp.btsciel.lab`).

Si le PC utilise le DNS de la box ou du lycée (`192.168.200.254` ou `1.1.1.1`), celui-ci ne connaît pas la zone privée `btsciel.lab` et la jonction échouera immédiatement. En configurant **`192.168.200.170`** comme DNS primaire (et `1.1.1.1` en secondaire pour conserver l'accès Internet), le serveur répond pour le domaine local et transfère les requêtes publiques vers Internet.

### 4.2 Configuration en PowerShell (Administrateur)

1. Fais un clic droit sur le bouton **Démarrer** (`Win + X`) et ouvre **Terminal (administrateur)** (ou *Windows PowerShell (admin)*).
2. Exécute les commandes suivantes pour identifier automatiquement la carte réseau active, appliquer le DNS du serveur et vider le cache de résolution :

```powershell
# Identifier l'interface réseau active (Wi-Fi ou Ethernet connecté)
$nic = Get-NetAdapter | Where-Object Status -eq "Up" | Select-Object -First 1

# Définir le contrôleur de domaine comme DNS principal
Set-DnsClientServerAddress -InterfaceIndex $nic.InterfaceIndex -ServerAddresses ("192.168.200.170", "1.1.1.1")

# Vider le cache DNS local
ipconfig /flushdns
```

### 4.3 Vérification de la résolution DNS

Contrôle que le poste résout correctement le domaine `btsciel.lab` ainsi que l'alias du partage réseau `partages.bryan.fr` :

```powershell
Resolve-DnsName btsciel.lab
Resolve-DnsName partages.bryan.fr
```

Les deux commandes doivent retourner l'adresse **`192.168.200.170`**.

---

## 5. Étape 2 — Jonction du poste client au domaine

### 5.1 Principe technique de la jonction

Lorsqu'un ordinateur rejoint un domaine Active Directory, deux actions se produisent simultanément :

1. Un **objet ordinateur** (`CN=NOM-DU-PC,CN=Computers,DC=btsciel,DC=lab`) est créé dans l'annuaire Active Directory avec son propre mot de passe machine géré automatiquement par Windows.
2. Le poste établit une **relation d'approbation** (*Secure Channel*) avec le contrôleur de domaine, lui permettant de télécharger et d'appliquer les stratégies de groupe (**GPO**) liées à la configuration ordinateur.

### 5.2 Exécution de la jonction et redémarrage

Dans la même fenêtre **Terminal (administrateur)**, exécute la commande suivante :

```powershell
Add-Computer -DomainName "btsciel.lab" -Credential "BTSCIEL\Administrateur" -Restart -Force
```

1. Une fenêtre Windows de demande d'identifiants apparaît à l'écran.
2. Demande à l'administrateur du serveur de saisir le mot de passe du compte **`BTSCIEL\Administrateur`** et de valider.
3. Le poste enregistre son appartenance au domaine et **redémarre automatiquement** pour finaliser la prise en compte des stratégies ordinateur.

> 💡 **Alternative graphique :** Il est également possible d'effectuer cette manipulation via l'interface classique en exécutant `sysdm.cpl` (`Win + R`) > bouton **Modifier...** > cocher **Domaine** > saisir `btsciel.lab` > valider et redémarrer.

---

## 6. Étape 3 — Première connexion et ouverture de session domaine

### 6.1 Sélection du compte domaine sur l'écran de verrouillage

Après le redémarrage, Windows affiche par défaut le dernier compte local utilisé sur l'ordinateur. Pour ouvrir une session avec ton compte Active Directory :

1. Clique en bas à gauche de l'écran de connexion sur **Autre utilisateur**.
2. Vérifie que la mention sous les champs indique bien **`Se connecter à : BTSCIEL`**.
3. Saisis ton identifiant et le mot de passe temporaire :
   * **Identifiant :** `prenomNom@btsciel.lab` (ex. `acanto@btsciel.lab`)
   * **Mot de passe :** `Stgab85290!`

### 6.2 Changement obligatoire du mot de passe

Pour des raisons de sécurité, l'attribut Active Directory **`pwdLastSet = 0`** (*L'utilisateur doit changer le mot de passe à la prochaine ouverture de session*) est activé sur chaque compte élève créé :

1. Dès la validation du mot de passe temporaire, Windows affiche le message : *« Le mot de passe de l'utilisateur doit être modifié avant la connexion »*.
2. Clique sur **OK**, saisis un **nouveau mot de passe personnel** respectant la politique de complexité du domaine (minimum 7 caractères, incluant majuscules, minuscules et chiffres/symboles), confirme-le et valide.
3. Windows prépare alors un **nouveau profil utilisateur** dédié au compte du domaine dans `C:\Users\<identifiant>.BTSCIEL`.

---

## 7. Étape 4 — Environnement automatisé par GPO

Une fois la session ouverte, deux **objets de stratégie de groupe (GPO)** liés à la racine du domaine `btsciel.lab` configurent automatiquement l'environnement de travail sans aucune action manuelle de l'élève.

### 7.1 Mappage automatique des lecteurs réseau (`Mappage-Lecteurs-Reseau`)

Cette GPO agit au niveau **Configuration utilisateur > Préférences > Paramètres Windows > Mappages de lecteurs** :

| Lettre | Chemin UNC | Étiquette affichée | Cible (Filtrage) | Droits d'accès |
|---|---|---|---|---|
| **`S:`** | `\\partages.bryan.fr\Partage` | `Partage` | Tous les utilisateurs du domaine | Lecture / Écriture |
| **`W:`** | `\\WinSrv2025-Bts-Ciel.btsciel.lab\Deploy` | `Deploy Admins` | Groupe `BTSCIEL\Admins du domaine` uniquement | Contrôle total (Admin) |

* **Côté élève :** Ouvre l'Explorateur de fichiers (`Win + E`) > **Ce PC** ; le lecteur **`Partage (\\partages.bryan.fr) (S:)`** est présent dans la rubrique *Emplacements réseau*. Toute tentative d'accès manuel à `\\WinSrv2025-Bts-Ciel.btsciel.lab\Deploy` renvoie un message **Accès refusé**.

### 7.2 Déploiement logiciel silencieux (`Deploiement-Logiciels`)

Cette GPO exécute au démarrage du poste le script PowerShell **`\\WinSrv2025-Bts-Ciel.btsciel.lab\Deploy\install-apps.ps1`** sous le compte système local (`NT AUTHORITY\SYSTEM`) :

1. Le script lit la liste des paquets définie dans **`apps.txt`** sur le serveur (`Microsoft.VisualStudioCode`, `WiresharkFoundation.Wireshark`, `iReasoning.MIBBrowser`, `Git.Git`).
2. Pour chaque logiciel absent du poste, il lance une installation silencieuse à l'échelle de la machine (`winget install --silent --scope machine`).
3. Il crée automatiquement un dossier nommé **`Apps`** sur le **Bureau public** (`C:\Users\Public\Desktop\Apps`) et dans le **menu Démarrer** (`C:\ProgramData\Microsoft\Windows\Start Menu\Programs\Apps`) regroupant les raccourcis des applications déployées.

> ⏱️ **Délai d'installation :** Le téléchargement et l'installation silencieuse s'exécutent en arrière-plan lors des **2 à 3 premières minutes** suivant le démarrage du PC.

---

## 8. Étape 5 — Basculer entre compte domaine et compte local

### 8.1 Aucune perte de données personnelles

Intégrer un ordinateur à un domaine **ne supprime ni ne modifie** ton compte local Windows :

* Ton compte local reste intact dans `C:\Users\<TonNomLocal>` avec tes documents, tes paramètres et tes logiciels personnels.
* Ton compte de domaine dispose de son propre répertoire isolé dans `C:\Users\<identifiant>.BTSCIEL`.

### 8.2 Revenir sur son compte local Windows

Pour repasser à tout moment sur ton compte personnel habituel :

1. Verrouille ta session (`Win + L`) ou clique sur **Se déconnecter** dans le menu Démarrer.
2. Sur l'écran de connexion, clique en bas à gauche sur **Autre utilisateur**.
3. Dans le champ **Nom d'utilisateur**, préfixe le nom de ton compte local par **`.\`** (point suivi d'un antislash) :
   ```text
   .\TonNomUtilisateurLocal
   ```
   *(Exemple : si ton dossier personnel dans `C:\Users\` se nomme `BTS CIEL`, saisis **`.\BTS CIEL`** — la mention sous les champs bascule immédiatement sur `Se connecter à : NOM-DE-TON-PC`).*
4. Saisis ton mot de passe local habituel et valide.

---

## 9. Étape 6 — Quitter le domaine et restaurer le poste

À la fin du TP (ou si tu ne souhaites plus que ton PC personnel soit rattaché au laboratoire), il est recommandé de **remettre le DNS en automatique (DHCP)** et de **quitter proprement le domaine** afin d'éviter des délais d'attente au démarrage lorsque le serveur `192.168.200.170` est éteint.

1. Connecte-toi avec ton **compte local administrateur** (`.\TonNomUtilisateurLocal`).
2. Ouvre un **Terminal (administrateur)** (`Win + X`) et exécute les commandes suivantes :

```powershell
# 1. Rétablir la configuration DNS automatique (DHCP)
$nic = Get-NetAdapter | Where-Object Status -eq "Up" | Select-Object -First 1
Set-DnsClientServerAddress -InterfaceIndex $nic.InterfaceIndex -ResetServerAddresses
ipconfig /flushdns

# 2. Quitter le domaine btsciel.lab et basculer en groupe de travail WORKGROUP
Remove-Computer -UnjoinDomainCredential "BTSCIEL\Administrateur" -PassThru -Verbose -Restart -Force
```

3. Saisis le mot de passe de `BTSCIEL\Administrateur` lorsqu'il est demandé (si le serveur n'est plus joignable, clique sur **Annuler** dans la fenêtre d'identifiants pour forcer la sortie locale hors ligne).
4. Après le redémarrage, ton PC est revenu à son état d'origine en **Workgroup**.

---

## 10. Dépannage des erreurs courantes

| Symptôme / Message d'erreur | Cause probable | Solution |
|---|---|---|
| *« Impossible de contacter un contrôleur de domaine Active Directory pour le domaine btsciel.lab »* | Le DNS du poste ne pointe pas vers `192.168.200.170` ou le PC n'est pas sur le même réseau que le serveur. | Vérifier `ipconfig /all` (DNS = `192.168.200.170`), exécuter `ipconfig /flushdns` et tester `Test-Connection 192.168.200.170`. |
| *« Aucun serveur d'accès n'est actuellement disponible pour traiter la demande d'ouverture de session »* | La session a été ouverte trop vite après le démarrage ou le canal sécurisé a expiré. | Attendre 15 secondes que l'interface réseau soit initialisée, ou vérifier la synchronisation de l'heure entre le client et le serveur (Kerberos tolère au maximum **5 minutes** d'écart d'horloge). |
| Le lecteur **`S:`** n'apparaît pas dans **Ce PC** | Les préférences utilisateur GPO n'ont pas encore été appliquées lors de la première ouverture de session. | Ouvrir un terminal standard et exécuter `gpupdate /force`, puis fermer et rouvrir la session Windows. |
| Le dossier **`Apps`** est vide juste après la connexion | Le script `install-apps.ps1` est encore en cours de téléchargement des paquets via Winget en arrière-plan. | Patienter 2 à 3 minutes puis actualiser le Bureau (`F5`). Vérifier les logiciels installés avec `winget list`. |
| *« Accès refusé »* sur `\\WinSrv2025-Bts-Ciel.btsciel.lab\Deploy` | Comportement normal pour un compte élève. | Le partage `Deploy` est restreint par permissions SMB et NTFS aux seuls `Admins du domaine` et `Ordinateurs du domaine`. |

---

## 11. Ressources et pour aller plus loin

### 📚 Références officielles et fiables

| Ressource | URL |
|---|---|
| Microsoft Learn — Architecture Active Directory DS | [learn.microsoft.com/fr-fr/windows-server/identity/ad-ds](https://learn.microsoft.com/fr-fr/windows-server/identity/ad-ds/get-started/virtual-dc/active-directory-domain-services-overview) |
| Microsoft Learn — Stratégies de groupe (GPO) | [learn.microsoft.com/fr-fr/windows-server/identity/ad-ds/manage/group-policy](https://learn.microsoft.com/fr-fr/windows-server/identity/ad-ds/manage/group-policy/group-policy-overview) |
| Documentation PowerShell — `Add-Computer` | [learn.microsoft.com/fr-fr/powershell/module/microsoft.powershell.management/add-computer](https://learn.microsoft.com/fr-fr/powershell/module/microsoft.powershell.management/add-computer) |
| Documentation Winget — Gestionnaire de paquets Windows | [learn.microsoft.com/fr-fr/windows/package-manager/winget](https://learn.microsoft.com/fr-fr/windows/package-manager/winget/) |

### 🛠️ Commandes PowerShell essentielles à retenir

```powershell
# Vérifier l'appartenance actuelle au domaine d'un poste
(Get-CimInstance Win32_ComputerSystem).Domain

# Afficher le compte actuellement connecté (Domaine\Utilisateur ou PC\Utilisateur)
whoami

# Forcer la mise à jour immédiate des stratégies de groupe (Ordinateur + Utilisateur)
gpupdate /force

# Afficher le rapport complet des GPO appliquées sur le poste
gpresult /r
```

---

## Résumé — Ce qu'il faut retenir

| Concept | À retenir |
|---|---|
| **Domaine AD (`btsciel.lab`)** | Centralise l'authentification (Kerberos), les comptes et la configuration des postes |
| **DNS (`192.168.200.170`)** | Indispensable pour localiser le contrôleur de domaine via les enregistrements SRV |
| **`Add-Computer`** | Commande PowerShell permettant d'intégrer un poste Windows au domaine |
| **Format de connexion** | `identifiant@btsciel.lab` (ou `BTSCIEL\identifiant`) pour le domaine ; `.\utilisateur` pour le compte local |
| **GPO Utilisateur** | Monte automatiquement le lecteur réseau **`S:`** (`\\partages.bryan.fr\Partage`) à l'ouverture de session |
| **GPO Ordinateur** | Exécute `install-apps.ps1` au démarrage sous `SYSTEM` et crée le dossier **`Apps`** |
| **Cloisonnement** | Le partage `Deploy` (`W:`) est réservé aux administrateurs ; le compte local reste intact |
| **`Remove-Computer`** | Permet de quitter proprement le domaine et de restaurer le poste en groupe de travail |

---

*Cours rédigé dans le cadre de la formation BTS CIEL-IR.*
