# Show-Me State · checkout exercise

Open the [judge guide online](https://dirotech.github.io/show-me-state-demo/START-HERE.html), or download this folder and open [START-HERE.html](START-HERE.html). The [sample checkout](index.html) and [19-second recording](checkout.mp4) run without a server. The Jira app is installed separately through the Devpost installation link.

Choose your Jira space type in the guide and follow the steps to test one transition into Done. The guide follows your answers and never connects to Jira. The full instructions below the walkthrough also work with JavaScript disabled.

For the review, unzip [the six sample screenshots](checkout-proof.zip), attach all six PNGs to the test ticket and link five of them. Leave `action-failed.png` for last. The [file guide](START-HERE.html#files) shows which screenshot belongs to each situation. The broken checkout example is deliberately excluded from the ZIP.

## Try it manually

1. In **Before fix**, replace the street address with `84 Lake Road, Apt 2`. Place the order. All five fields go blank after a simulated timeout.
2. In **After fix**, make the same edit and place the order. Check that the error explains the timeout and the edited address remains. Choose **Try again** to reach confirmation.
3. Reset with the circular arrow. Clear a field to see disabled submission, enter an invalid email to test validation, or use Tab to check the focus ring.

All information is fictional. The first valid submission in each run times out locally. The second succeeds. Switching versions resets the form. No data is sent anywhere. This example is independent of Jira.

## Optional browser checks

Use Node.js 24.22.1, npm and Google Chrome. From this folder, run `npm ci --ignore-scripts` once to install the pinned development dependency, Playwright. It drives a new offline Chrome profile.

| Command | Expected result |
| --- | --- |
| `npm test` | The suite passes, including a negative control that expects the original data loss. |
| `npm run check:before` | Intentionally exits with a failed assertion showing five empty strings. |
| `npm run check:after` | The very same assertion passes with all five edited values intact. The retry reaches confirmation. |
| `npm run capture` | Runs the suite and replaces the PNGs in `evidence/`. |
| `npm run record` | Replaces `checkout.mp4`. Requires FFmpeg with libx264 on PATH. |

After regenerating the screenshots, refresh the download with `zip -X -j checkout-proof.zip evidence/validation-error.png evidence/in-progress.png evidence/action-failed.png evidence/success.png evidence/disabled.png evidence/focus-visible.png` and check its contents before publishing.

Run the two individual checks separately. A failed browser launch is an environment issue and does not demonstrate data loss.

## Optional coding agent exercise

After configuring the remote server as described in the [guide](START-HERE.html), give a compatible client the [skill file](skills/check-ui-proof/SKILL.md), the actual key and this folder. Leave the failed-action row open in Jira.

> Call Show-Me State’s Get missing proof for WEB-86. Pick the missing behavior and run the corresponding browser check in this local demo against both versions. Tell me what changed and which screenshot to review. Leave Jira unchanged.

The remote tool reads the ticket. The coding agent uses the local test. A person reviews the result and records proof in Jira. You can also test the tool without a coding agent or this folder.
