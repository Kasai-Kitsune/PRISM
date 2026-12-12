# GitHub Pages deployment

This is a Vite + React application. GitHub Pages must receive the production build in `dist/`, not the repository's source files.

1. Push this project to the repository's default branch. The included workflow currently listens to `main`; change `.github/workflows/deploy.yml` if your default branch has a different name.
2. In the repository, open **Settings → Pages**. Set **Build and deployment → Source** to **GitHub Actions**.
3. Open the **Actions** tab and confirm that **Deploy PRISM to GitHub Pages** completes successfully.
4. Open the Pages URL shown by the deployment.

`vite.config.ts` uses `base: './'`, so built assets resolve correctly both at a repository subpath (for example, `https://OWNER.github.io/REPOSITORY/`) and at a root site.
