const repo = process.env.GITHUB_REPOSITORY?.split("/")[1] || "";
const owner = process.env.GITHUB_REPOSITORY_OWNER || process.env.GITHUB_REPOSITORY?.split("/")[0] || "";
const isGithubActions = process.env.GITHUB_ACTIONS === "true";
const isUserPage = repo && owner && repo.toLowerCase() === `${owner.toLowerCase()}.github.io`;
const basePath = isGithubActions && repo && !isUserPage ? `/${repo}` : "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  assetPrefix: basePath ? `${basePath}/` : undefined,
  images: {
    unoptimized: true
  }
};

export default nextConfig;
