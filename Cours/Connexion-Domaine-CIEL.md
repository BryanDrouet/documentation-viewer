# Tutoriel : Rejoindre le domaine `btsciel.lab` (tout en conservant son compte local)

Ce guide explique comment connecter ton PC Windows 11 au serveur Active Directory du labo (`192.168.200.170`) pour accéder au partage réseau et aux applications déployées, sans perdre l'accès à ton compte Windows habituel.

---

## Prérequis
* Être connecté au **même réseau** que le serveur (Wi-Fi ou Ethernet de la salle).
* Disposer de **Windows 11 Professionnel ou Éducation** *(l'édition Famille ne permet pas de joindre un domaine Active Directory)*.
* Avoir reçu ton identifiant domaine (ex. `acanto@btsciel.lab`) et le mot de passe temporaire : `Stgab85290!`.

---

## Étape 1 : Configurer le DNS et rejoindre le domaine

1. Fais un clic droit sur le menu **Démarrer** (`Win + X`) et ouvre **Terminal (administrateur)** (ou *Windows PowerShell (admin)*).
2. Copie-colle et exécute les commandes suivantes :

```powershell
# 1. Récupérer la carte réseau active et pointer le DNS vers le serveur du labo
$nic = Get-NetAdapter | Where-Object Status -eq "Up" | Select-Object -First 1
Set-DnsClientServerAddress -InterfaceIndex $nic.InterfaceIndex -ServerAddresses ("192.168.200.170", "1.1.1.1")
ipconfig /flushdns

# 2. Joindre le domaine btsciel.lab et redémarrer le PC
Add-Computer -DomainName "btsciel.lab" -Credential "BTSCIEL\Administrateur" -Restart -Force
```

3. Une fenêtre d'authentification s'ouvre : demande à l'administrateur du serveur de saisir le mot de passe du compte `BTSCIEL\Administrateur`.
4. Ton ordinateur redémarre automatiquement.

---

## Étape 2 : Se connecter avec son compte du domaine

Au redémarrage, Windows te propose par défaut ton dernier compte utilisé :

1. Clique en bas à gauche sur **Autre utilisateur**.
2. Saisis ton identifiant complet (ex. `acanto@btsciel.lab`) et le mot de passe temporaire : `Stgab85290!`.
3. Windows te demande immédiatement de **modifier ton mot de passe** : choisis un mot de passe personnel et valide.
4. Une fois sur le bureau, patiente **2 à 3 minutes** :
   * Le lecteur réseau **`Partage (\\partages.bryan.fr) (S:)`** apparaît automatiquement dans **Ce PC**.
   * Un dossier **`Apps`** apparaît sur le **Bureau** et dans le **menu Démarrer** avec les logiciels installés en arrière-plan.

---

## Étape 3 : Revenir sur ton compte local habituel

Rejoindre un domaine **ne supprime pas** ton compte local, tes fichiers ni tes logiciels personnels. Pour rebasculer dessus à tout moment :

1. Verrouille ta session (`Win + L`) ou déconnecte-toi.
2. Clique en bas à gauche sur **Autre utilisateur**.
3. Dans le champ **Nom d'utilisateur**, tape **`.\`** suivi du nom de ton compte local :
   ```text
   .\TonNomUtilisateurLocal
   ```
   *(Exemple : si ton dossier dans `C:\Users\` s'appelle `Aurelien`, tape `.\Aurelien` — la mention « Se connecter à : NOM-DE-TON-PC » s'affiche juste en dessous).*
4. Entre ton mot de passe local habituel (ou ton code PIN une fois connecté).

---

## Optionnel : Quitter le domaine et remettre le DNS en automatique

Si tu souhaites remettre ton PC exactement dans son état d'origine à la fin du TP, ouvre un **Terminal (administrateur)** et exécute :

```powershell
# Remettre le DNS en automatique (DHCP)
$nic = Get-NetAdapter | Where-Object Status -eq "Up" | Select-Object -First 1
Set-DnsClientServerAddress -InterfaceIndex $nic.InterfaceIndex -ResetServerAddresses
ipconfig /flushdns

# Quitter le domaine btsciel.lab et redémarrer
Remove-Computer -UnjoinDomainCredential "BTSCIEL\Administrateur" -PassThru -Verbose -Restart -Force
```
