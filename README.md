# Graham Okojie · Data analyst portfolio

A static portfolio site (plain HTML + CSS, no build step) that deploys to GitHub Pages at
**https://grahamokojie1.github.io**.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Home page: hero, projects, skills, about, contact |
| `projects/case-study-template.html` | Case study template (problem, data, approach, dashboard embed, insights, impact) |
| `assets/css/style.css` | All styling. Colours are at the top (`--c1` … `--c6`) |
| `assets/thumbs/*.svg` | Colourful placeholder chart thumbnails (swap for screenshots of your dashboards) |
| `assets/og-image.png` | 1200×630 preview image used by LinkedIn and other link previews |
| `LICENSE` | All rights reserved notice (no open licence) |
| `.github/workflows/deploy.yml` | Deploys the site every time you push to `main` |

Search the HTML for `EDIT:` to find everything you need to personalise.

## Copyright and protecting your work

The footer says "© Graham Okojie. All rights reserved." and the `LICENSE` file states that nobody may
copy or reuse the site or its contents without your written permission. There is deliberately no open
source licence.

Keep in mind that a GitHub Pages site on a free account is public, so anyone can view the page and its
HTML. A licence makes your rights clear but can't physically stop copying. To protect the work that
matters most:

- **Keep project code and raw data in private repositories.** Only put what you are happy to show
  publicly in this site repo. You can share private repos with an employer by adding them as a collaborator.
- **Show results, not raw files.** Use screenshots, short write-ups and embedded dashboards rather than
  downloadable datasets or notebooks.
- **Check dashboard settings.** On Tableau Public you can turn off "Allow workbook downloads" for each viz,
  and Power BI "Publish to web" links are public to anyone who has them, so only publish non-sensitive data.
- **Never publish employer or client data.** Use public or synthetic datasets for portfolio projects.

## Put it online (about 5 minutes)

1. On GitHub, create a **public** repository named exactly `GrahamOkojie1.github.io`.
2. Upload these files (drag the folder contents into "Add file > Upload files", keep the `.github` folder) or push with git:
   ```bash
   git init && git add . && git commit -m "First version of portfolio"
   git branch -M main
   git remote add origin https://github.com/GrahamOkojie1/GrahamOkojie1.github.io.git
   git push -u origin main
   ```
   Note: the GitHub web uploader can skip hidden folders like `.github`. If it does, create
   `.github/workflows/deploy.yml` with "Add file > Create new file" and paste the contents in.
3. In the repo go to **Settings > Pages** and set **Source** to **GitHub Actions**.
4. Open the **Actions** tab and wait for "Deploy site to GitHub Pages" to go green (re-run it if it ran before step 3).
5. Visit https://grahamokojie1.github.io and add that link to your LinkedIn (Featured section and Contact info).

## Replacing a placeholder project

1. Copy `projects/case-study-template.html` to e.g. `projects/retail-sales.html` and fill it in.
2. In `index.html`, update that project card: image, title, text, tool chips, result and link. Delete the `placeholder-tag` span.
3. For the thumbnail, a 16:10 screenshot of your dashboard (e.g. 1280×800 PNG) in `assets/thumbs/` works best.
4. To embed a live dashboard, follow the comment above the "The dashboard" section in the case study (Tableau Public, Power BI Publish to web, or Streamlit).

## Updating the site

- To add a project, copy an `<article class="project">` block in `index.html` and copy `projects/case-study-template.html` for its case study.
- To update your CV or photo, replace `assets/Graham-Okojie-CV.pdf` or `assets/photo.jpg`.
