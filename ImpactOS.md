# ImpactOS — Formulaires (Forms) vs Exécutions (Runs) : Note de nettoyage pour les développeurs

**Date :** 11 octobre 2026
**Dépôt :** `FuturestudiointernalOPS/Internal-Incubation-Management-Tracking-System-PWA-`
**Type :** Refactorisation / nettoyage — **aucun changement de comportement, aucune modification du schéma, aucune refonte de l'interface, aucune migration de données.**

> **Instructions de transmission** (à inclure avec le fichier) :
> « Il s'agit d'une opération de nettoyage, et non d'une nouvelle fonctionnalité. On observe deux types de duplication dans la section "Formulaires/Exécutions" (Forms/Runs) de la plateforme : une requête de lecture en base de données est répétée douze fois, et une règle — selon laquelle "l'exécution prévaut sur le formulaire" — est réimplémentée à plusieurs endroits. L'objectif est de conserver un comportement identique, d'ajouter des tests et de faire un compte-rendu en suivant le format indiqué à la fin. »

---

## Résumé pour le relecteur pressé

- **Tâche 1 :** Douze fonctions exécutent la même requête `SELECT * FROM platform_forms WHERE id = ?`. Il faut les regrouper en une seule fonction. Aucun changement d'API ni de comportement.
- **Tâche 2 :** La règle « l'exécution prévaut sur le formulaire » (utilisée pour l'automatisation et les e-mails) est *déjà* centralisée. Il subsiste cependant trois légères incohérences : l'interface des « Exécutions » (Runs UI) réimplémente cette règle, le calcul des scores est géré manuellement au sein d'un contrôleur, et les clés spécifiques aux « Exécutions » ne disposent pas d'emplacement documenté.
- Le seul point réellement délicat réside dans les subtilités propres à chaque règle (une valeur absente équivaut à « activé » ; `enabled:false` entraîne une propagation vers le niveau supérieur ; une valeur explicite comme `0` ou `""` constitue un choix délibéré). Ces nuances doivent être préservées à l'identique.
- Découpage du travail : La première étape de la Tâche 1 est sans risque et peut être déployée indépendamment.

---

## Contexte (30 secondes)

La plateforme distingue le **Formulaire** (le modèle réutilisable : `platform_forms` + `platform_form_fields`) de l'**Exécution** (une instance concrète de ce formulaire : `platform_form_runs` — incluant les soumissions, les évaluations et les e-mails). Une exécution peut remplacer les paramètres initialement définis dans le formulaire. **Cette conception est correcte : ne la modifiez pas.** Le problème réside dans la *duplication aux points d'entrée* : la même opération de lecture est écrite douze fois, et la logique décisionnelle « l'exécution prime sur le formulaire » est recalculée à plus d'endroits que nécessaire. Il s'agit ici d'une opération de nettoyage visant à rendre cette partie du code plus claire et à éviter d'avoir à effectuer des modifications à de multiples endroits.

Lisez d'abord `AGENTS.md`. Respectez la structure en couches : **models = SQL uniquement**, **services = décisions, sans SQL**, **routes = contrôleurs légers**.

---

## TÂCHE 1 — Une seule recherche de formulaire au lieu de douze

Douze fonctions exécutent une instruction identique octet pour octet, sous douze noms différents :

| N° | Fichier | Fonction |
|---|---|---|
| 1 | `src/models/formRuns/readsAndHelpers/reviews.js` | `getFormById` |
| 2 | `src/models/formRuns/writesPost.js` | `getFormForSubmissionAutomationById` |
| 3 | `src/models/formRuns/writesPost.js` | `getFormForInsertSubmissionAutomationById` |
| 4 | `src/models/formRuns/writesPost.js` | `getFormForManualAddAutomationById` |
| 5 | `src/models/formRuns/writesPost.js` | `getFormForActivationRetryById` |
| 6 | `src/models/formRuns/writesPost.js` | `getFormForActivationSendById` |
| 7 | `src/models/forms/platform.js` | `getPlatformFormById` |
| 8 | `src/models/investorApplication.js` | `getFormByIdForInvestorSeed` |
| 9 | `src/models/platformAi/evaluation.js` | `getFormForAutoApprove` |
| 10 | `src/models/platformAi/founderAssessment.js` | `getFormForSnapshot` |
| 11 | `src/models/platformAi/generation.js` | `getFormForAiAnalysis` |
| 12 | `src/models/publicFormRuns.js` | `getFormById` |

> **Ne touchez PAS à `getPlatformFormById` dans `src/models/platformImport.js`.** Bien que le nom soit identique, la requête est *différente* (`SELECT id, name`, `parseInt(formId)`). Cette fonction ne fait pas partie des douze ; la fusionner modifierait le comportement existant.

### Étape 1 (obligatoire) — une requête unique, les onze autres y délèguent

```js
// src/models/forms/platform.js — l'instruction unique
export async function selectFormRowById(formId) {
return db.execute({ sql: "SELECT * FROM platform_forms WHERE id = ?", args: [formId] });
}

// chacune des onze autres fonctions conserve son NOM et ses points d'appel, mais son corps devient :
export async function getFormForSnapshot(formId) {
return selectFormRowById(formId);
}
```

**Validation :** `grep -rn "SELECT \* FROM platform_forms WHERE id = ?" src/models` renvoie exactement **un** résultat. Aucun changement au niveau des points d'appel. Aucun changement de comportement. ### Étape 2 (facultative — uniquement après la fusion et la validation de l'étape 1)

Supprimez les onze noms et mettez à jour les points d'appel ainsi que les fichiers d'exportation (« barrels ») correspondants :

- `src/services/platform/formRuns/submitters.js` (3)
- `src/services/platform/formRuns/sends.js` (2)
- `src/services/platform/formRuns/review.js` (1)
- `src/services/platform/analysis.js` (1)
- `src/models/platform/ai/autoApprove.js` (1)
- la liste des noms dans `export default {}` au sein de `src/models/investorApplication.js`
- les fichiers d'exportation (« barrels ») `@/models/formRuns` et `@/models/platformAi`

**Éléments impactés à l'étape 2 :** les « factories » de tests qui utilisent des « stubs » pour ces noms (par exemple, `src/__tests__/platform-forms-collections.test.js` simule `getPlatformFormById`). Redirigez chaque « mock » vers le nom qui subsiste — **ne supprimez pas les assertions**.

---

## Tâche 2 — Règle unique de priorité « exécution sur formulaire »

**Déjà centralisé — réutilisez, ne réécrivez pas :**

- `src/lib/platform/automationSettings.js` → `resolveAutomationFlag(form, run, path)` (priorité : exécution > formulaire > valeur par défaut `true`), `effectiveAutomation`, `hasRunAutomationOverride`, `AUTOMATION_FLAG_PATHS`
- `src/lib/email/templates.js` → `getTemplate` (priorité : exécution > formulaire > défaut plateforme), `getDesignedTemplate` (priorité : exécution > formulaire > vide), `resolveResultDelayMinutes` (priorité : exécution > formulaire > 0)

### Les trois points de divergence

**2a — L'interface utilisateur (UI) réimplémente la règle d'automatisation.**
`src/app/platform/runs/actions/runAutomation.js` contient des copies locales (`runAutomationValue`, `isRunAutomationOverride`).
→ Importez `resolveAutomationFlag` / `hasRunAutomationOverride` depuis `@/lib/platform/automationSettings` et supprimez les copies locales. (Il s'agit de fonctions simples, sans import côté serveur ; leur utilisation côté client est donc sans risque.)

**2b — La priorité du système de notation (scoring) est définie manuellement au sein d'un contrôleur.**
`src/app/api/platform/form-runs/handlers/get.js` effectue le traitement suivant : `run.scoring?.enabled ? run : form.scoring?.enabled ? form : off`.
→ Extrayez cette logique dans une fonction utilitaire exportée, aux côtés des autres fonctions de résolution :

```js
export function resolveRunScoring(formSettings, runSettings) {
const run = runSettings?.scoring; 
if (run?.enabled) return run; 
const form = formSettings?.scoring; 
if (form?.enabled) return form; 
return null;
}
```

→ Utilisez cette même fonction utilitaire pour la lecture des détails d'une exécution, ainsi que pour vérifier si l'évaluation par IA est activée pour un formulaire donné lors de la soumission. De cette manière, les deux processus s'appuient sur une règle **unique**. **2c — les clés spécifiques aux exécutions (« run-only ») n'ont pas d'emplacement dédié.**
Les paramètres `output_instruction`, `report_file` (service de rapport / interface des exécutions), `auto_close` et `anonymous` (`src/services/platform/formRuns/detail.js`) sont actuellement lus de manière ponctuelle (« ad hoc »).
→ Créez **une structure de paramètres documentée** (un fichier répertoriant chaque clé, son niveau — formulaire / exécution / les deux —, sa règle et sa valeur par défaut). Généralisez le chargeur existant `getRunTemplateSettingsForDecisionById(runId)` en `getRunSettingsContextById(runId)`, tout en **conservant l'ancien nom en tant qu'alias** (utilisé par divers services et tests).

### Sémantique à préserver impérativement (choix délibérés, et non des bugs)

| Règle | Comportement attendu |
|---|---|
| Indicateurs d'automatisation (« flags ») | **L'absence équivaut à « activé » (ON).** Seule une valeur explicite `false` désactive l'indicateur, quel que soit le niveau. La valeur par défaut ne doit jamais être « désactivé » (OFF). |
| Scoring | Si `run.scoring` est présent mais contient `enabled:false`, la configuration doit **se reporter au niveau du formulaire** — ne pas aplatir cette structure. |
| Délai / modèles | Une valeur explicite `0` ou une chaîne vide `""` constitue un *choix délibéré* (arrêt / report au niveau supérieur), et non une valeur manquante. Maintenez strictement la sémantique de `resolveResultDelayMinutes`. |
| Objet de paramètres | L'opération `PUT` sur les paramètres d'exécution (« Run Settings ») écrase l'intégralité du blob JSONB. **Tout « resolver » ajouté doit être en lecture seule** ; une logique qui reconstruirait l'objet entraînerait la perte des clés inconnues (comme `report_file` ou de futures clés). |

### Vérification et rapport (ne pas effectuer de « corrections » silencieuses)

Le script `migrations/copy_form_automation_to_runs.sql` a **figé** l'état de l'automatisation dans les exécutions *existantes*, tandis que les nouvelles exécutions semblent s'appuyer sur le mécanisme dynamique (« live fallback ») présent dans `resolveAutomationFlag`. Vérifiez le comportement de `createRun` pour les nouvelles exécutions et documentez-le dans la structure des paramètres (ancien = instantané/snapshot, nouveau = dynamique/live fallback — ou autre). Communiquez vos conclusions.

### Tests basés sur des références fixes (« source-pin tests ») qui échoueront lors du refactoring — mettez-les à jour, ne les supprimez jamais.

| Fichier de test | Élément référencé | |---|---|
| `src/__tests__/result-email-schedule.test.js` | l'appel exact `resolveResultDelayMinutes(candidate.form_settings || {}, candidate.run_settings || {})` |
| `src/__tests__/result-email-founder-fit.test.js` | l'appel exact `getDesignedTemplate(settingsRow?.settings || {}, "result", settingsRow?.run_settings || {})` |
| `src/__tests__/run-output-instruction.test.js` | `run_settings?.output_instruction` dans le service de rapport (*report service*) |
| `src/__tests__/platform-runs-wiring.test.js` | les noms des `values` sur la page « Runs » (`runFormSettings`, `runSettings`) |
| `src/__tests__/email-template-chain.test.js` | le **comportement** de la chaîne (*chain*) — assurez-vous qu'il reste valide (tests au vert) et inchangé |

---

## Tests et preuves requis

1. **Caractérisation préalable.** Avant de modifier les points 2b/2c, ajoutez des tests qui figent la priorité actuelle (condition `enabled` liée au score, automatisation activée par défaut si absente, sémantique des valeurs `0` ou `""`). Ces tests doivent passer **avant** et **après** vos modifications.
2. Pour chaque tâche : exécutez les suites de tests ciblées mentionnées ci-dessus, lancez `npx eslint <fichiers modifiés>` (0 erreur), puis exécutez **`npm test`** (suite complète).
3. Exécutez **`npm run build`** avant d'ouvrir la *pull request* (PR).
4. Remarque : dans un environnement Windows utilisant des fins de ligne CRLF, il existe **2 échecs préexistants, sans lien avec ce travail** (`result-email-schedule.test.js:140`, `program-workspace-wiring.test.js:153`). Ne les considérez pas comme étant de votre fait et ne tentez pas de les « corriger » dans le cadre de cette intervention.
5. **Démontrez l'absence de changement de comportement :** pour chaque fonction de résolution (*resolver*) modifiée, présentez un tableau avant/après des entrées et des sorties (les valeurs doivent rester identiques).

## À NE PAS FAIRE

- Ne modifiez pas le schéma de la base de données, n'exécutez aucune migration et ne déplacez aucune donnée. - Modifier les autorisations, les URL ou le comportement des liens vers les formulaires publics.
- Toucher au concept de « Formulaire/Exécution » (Form/Run) ou à l'interface utilisateur des exécutions (Runs UI), au-delà du point 2a.
- Fusionner `platformImport.getPlatformFormById` (requête différente).
- Laisser du code mort : utiliser un délégué pour remplacer un doublon est acceptable ; en revanche, renommer une fonction ne doit pas laisser de code orphelin.

## Livraison

- Travaillez sur une branche dédiée. **La tâche 1, étape 1, peut faire l'objet d'une petite pull request (PR) distincte** — une approche sûre et facile à examiner rapidement.
- Privilégiez des commits de petite taille, chacun ciblant un aspect précis. Exemples d'objets de commit :
- `Mutualiser la recherche de lignes de formulaire (form-row) à l'échelle de la plateforme`
- `Centraliser la résolution des paramètres d'exécution via une règle unique`

## Compte-rendu (éléments attendus)

Pour chaque tâche/étape :

1. **État** — terminé / partiellement terminé / bloqué.
2. **Fichiers modifiés** (chemins d'accès), accompagnés d'une brève explication pour chacun.
3. **Tests** — nouveaux tests ajoutés, tests mis à jour (réorientés), commandes exécutées et résultats obtenus (ex: `Tests: X passed`, nombre total de tests).
4. **Preuve de l'absence de changement de comportement** — tableau comparatif « avant/après ».
5. **Résultat de la vérification par `grep`** pour la tâche 1 (doit renvoyer 1 seule occurrence, et non 12).
6. **Vos conclusions** concernant la question de la duplication automatisée (tâche 2).
7. **Éléments volontairement laissés intacts**, avec justification.
8. **Points incertains** — signalez-les ; ne faites pas de suppositions.

---

Si vos observations dans le code contredisent ces instructions, **interrompez votre travail et signalez-le** plutôt que d'improviser. Il s'agit d'une opération de nettoyage : toute modification imprévue du comportement est considérée comme un échec, et non comme un avantage.