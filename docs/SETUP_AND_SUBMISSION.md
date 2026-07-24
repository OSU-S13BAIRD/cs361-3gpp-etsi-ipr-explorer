# Milestone #1 Setup, Release, and Submission Instructions

## 1. Get the committed code

Open Terminal and run:

```bash
cd ~/Downloads

git clone https://github.com/OSU-S13BAIRD/cs361-3gpp-etsi-ipr-explorer.git
cd cs361-3gpp-etsi-ipr-explorer
```

If the repository is already cloned on your Mac, use:

```bash
cd ~/Downloads/cs361-3gpp-etsi-ipr-explorer
git switch main
git pull origin main
```

## 2. Run the Main Program

```bash
python3 app.py
```

Your default browser should open automatically. If it does not, open the localhost address printed in Terminal. Keep Terminal open while recording. Stop the program later with `Ctrl+C`.

## 3. Verify every required feature before recording

Use the following checklist:

1. Select **Use Sample Data** and verify that 15 records load.
2. Return to Import, choose `data/test_20_records.csv`, and select **Load File**. Verify that the replacement confirmation appears and **Cancel** preserves the current dataset.
3. Load `data/test_20_records.csv` again, select **Replace Dataset**, and verify that exactly 20 records load.
4. Return to Import, choose `data/invalid_missing_required.csv`, proceed through the replacement confirmation, and verify that the plain-language error appears without replacing the 20-record dataset. Select **Return to Current Results** to verify preservation.
5. Search for `Nokia` and verify matching records appear.
6. Set **Declaration type** to `Specific` and **3GPP generation** to `5G`, then select **Apply Filters**.
7. Select **Clear Filters** and verify that all 20 records return.
8. Search for `zzzz-no-match`; verify the No Results message and recovery buttons appear, then select **Browse All Records**.
9. Open `IPR-2026-001`, expand **Show / Hide Advanced Fields**, and return to results with the prior search preserved.
10. Open a record with no patent reference, such as `IPR-2026-007`, and verify that the missing value appears as **Not provided**.
11. Demonstrate Help, Field Help, table-density toggle, Undo Last Action, breadcrumbs, Back buttons, keyboard alternatives, and the replacement confirmation.

## 4. Run the automated tests

Open a second Terminal window in the repository and run:

```bash
python3 -m unittest discover -s tests -v
```

All nine tests should report `ok`, followed by `OK`. Leave this completed test output available for the quality-attribute portion of the recording.

## 5. Invalid-file demonstration

Use this sequence to demonstrate required-field validation and preservation:

1. In the app, return to Import.
2. Choose `data/invalid_missing_required.csv`.
3. Select **Load File**.
4. Show the plain-language missing-field error, then select **Return to Current Results** to prove that the current dataset is preserved.

## 6. Create the required GitHub release

After the code is present on `main`, run:

```bash
bash release_milestone.sh v1.0.0
```

The script runs the tests, pushes `main`, creates the release, and opens it. If the release already exists, it opens the existing release instead.

Manual alternative:

```bash
python3 -m unittest discover -s tests -v
git push origin main
gh release create v1.0.0 \
  --target main \
  --title "Milestone #1 - 3GPP ETSI IPR Submission Explorer" \
  --notes-file docs/RELEASE_NOTES.md
```

On the GitHub release page, confirm that the following are visible before recording:

- Version/tag `v1.0.0`
- Release title
- Release notes
- Source code download links

## 7. Record the video

1. Keep the app, passing test output, and GitHub release open in separate windows or tabs.
2. Set browser zoom so labels and timing values are readable.
3. Follow `docs/VIDEO_SCRIPT.md` in order.
4. Keep the final recording under five minutes.
5. Do not spend time explaining code unless needed for a quality attribute.
6. Review the final video and verify that audio, text, test output, and the release version are readable.

## 8. Submit

Upload the video using the course's required video-upload workflow, then embed that video in the assignment submission. Verify the embedded video plays before submitting.

## Security check

Never commit or record passwords, personal access tokens, API keys, `.env` files, private ETSI data, or other confidential information. This repository's `.gitignore` excludes common secret and local-configuration files, but you should still inspect `git status` before every commit.
