# Graham Okojie · Data analyst portfolio

A static portfolio site (plain HTML + CSS, no build step) that deploys to GitHub Pages at
**https://grahamokojie.com**.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Home page: 3D sales model, projects, experience, skills, about, contact |
| `cv.html` | The CV as a web page. Its button opens the PDF |
| `projects/*.html` | One case study per project |
| `assets/site.css` | All styling. Light and dark colours are at the top |
| `assets/site.js` | Menu, light/dark switch, chart viewer and animations |
| `assets/model.js` | The 3D sales model (uses three.js 0.160.0 from jsDelivr) |
| `assets/retail-data.js` | Monthly revenue totals used by the model |
| `assets/gallery-data.js` | Titles, notes and images for the larger chart view |
| `assets/projects/` | Chart images for each project |
| `assets/Graham-Okojie-CV.pdf` | The CV as a PDF |
| `assets/og-image.png` | 1200×630 preview image used by LinkedIn and other link previews |
| `LICENSE` | All rights reserved notice (no open licence) |
| `.github/workflows/deploy.yml` | Deploys the site every time you push to `main` |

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
5. Visit https://grahamokojie.com and add that link to your LinkedIn (Featured section and Contact info).

## Updating the site

- To add a project, copy an `<article class="project">` block in `index.html`, add its charts to `assets/projects/` and `assets/gallery-data.js`, and copy an existing page in `projects/` for its case study.
- To update your CV, replace `assets/Graham-Okojie-CV.pdf` and make the same changes in `cv.html`.
- To update your photo, replace `assets/photo.jpg`.
