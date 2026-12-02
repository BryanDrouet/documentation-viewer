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
7. [Dépannage rapide](#7-dépannage-rapide)

---

## 1. Prérequis

* **Système :** Windows 11 **Professionnel**, **Éducation** ou **Entreprise** *(l'édition Famille n'est pas compatible)*.
* **Réseau :** Être connecté au **même réseau** (Wi-Fi ou Ethernet de la salle) que le serveur `192.168.200.170`.
* **Identifiants :**
  * Compte élève : `prenomNom@btsciel.lab` (ex. `acanto@btsciel.lab`, `nmorande@btsciel.lab`, `ametteau@btsciel.lab`).
  * Mot de passe temporaire : `Stgab85290!`.
  * Compte admin (saisi par le responsable du serveur lors de la jonction) : `BTSCIEL\Administrateur`.

---

## 2. Étape 1 — Configurer le DNS et joindre le domaine

1. Fais un clic droit sur le bouton **Démarrer** (`Win + X`) et ouvre **Terminal (administrateur)**.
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

Une fois arrivé sur le bureau, patiente **2 à 3 minutes** que les stratégies (GPO) s'appliquent :

* **Lecteur réseau (`S:`) :** Ouvre l'Explorateur (`Win + E`) > **Ce PC** — le lecteur **`Partage (\\partages.bryan.fr) (S:)`** apparaît automatiquement sous *Emplacements réseau*.
* **Logiciels (`Apps`) :** Un dossier **`Apps`** se crée sur le **Bureau** et dans le **menu Démarrer** avec les outils installés en arrière-plan (*VS Code*, *Wireshark*, *MIB Browser*, *Git*).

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

Pour remettre ton PC dans son état d'origine, connecte-toi sur ton **compte local administrateur** (`.\TonNomUtilisateurLocal`), ouvre un **Terminal (administrateur)** (`Win + X`) et exécute :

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

## 7. Dépannage rapide

| Problème | Solution |
|---|---|
| *« Impossible de contacter un contrôleur de domaine »* | Vérifie que tu es sur le même réseau que le serveur et teste `Test-Connection 192.168.200.170`. |
| *« Aucun serveur d'accès disponible »* à la connexion | Attends 15 secondes que le réseau s'initialise ou vérifie que l'heure du PC est synchronisée (écart max : 5 min). |
| Le lecteur **`S:`** n'apparaît pas dans **Ce PC** | Ouvre un terminal standard, lance `gpupdate /force`, puis ferme et rouvre la session. |
| Le dossier **`Apps`** est encore vide | Patiente 2 à 3 minutes (installation Winget en cours) puis appuie sur `F5` sur le Bureau. |

---

*Fiche pratique rédigée dans le cadre de la formation BTS CIEL-IR.*
