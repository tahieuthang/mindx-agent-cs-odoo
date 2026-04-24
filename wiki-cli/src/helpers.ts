import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

export const config = {
  org: process.env.AZURE_ORG || "techkids",
  project: process.env.AZURE_PROJECT || "mindx-cs-wiki",
  pat: process.env.AZURE_PAT || "",
  wikiId: process.env.AZURE_WIKI_ID || "mindx-cs-wiki.wiki",
};

const baseApiUrl = `https://dev.azure.com/${config.org}/${config.project}/_apis/wiki/wikis/${config.wikiId}`;

function getAuthHeader() {
  return { Authorization: `Basic ${Buffer.from(`:${config.pat}`).toString("base64")}` };
}

export async function getWikiPage(sectionId: string): Promise<any | null> {
  const auth = getAuthHeader();
  try {
    const listUrl = `${baseApiUrl}/pages?recursionLevel=full&api-version=7.1`;
    const listRes = await axios.get(listUrl, { headers: auth });

    const findPage = (pages: any[]): any => {
      const normalize = (s: string) => s.toLowerCase().replace(/\.html$/, "").replace(/[- ]/g, "");
      for (const p of pages) {
        if (p.path && normalize(p.path).includes(normalize(sectionId))) return p;
        if (p.subPages) {
          const found = findPage(p.subPages);
          if (found) return found;
        }
      }
    };

    const pages = listRes.data.subPages || listRes.data.pages || [];
    const targetPage = findPage(pages);
    if (!targetPage) return null;

    const pageUrl = `${baseApiUrl}/pages?path=${encodeURIComponent(targetPage.path)}&includeContent=true&api-version=7.1`;
    const contentRes = await axios.get(pageUrl, { headers: auth });

    const parts = targetPage.path.split("/");
    const fileName = parts[parts.length - 1] || "unknown";
    const match = fileName.match(/^(\d+(?:\.\d+)?)-(.*)$/);

    return {
      title: match ? match[2].replace(/-/g, " ") : fileName.replace(/-/g, " "),
      markdown: contentRes.data.content || "Empty"
    };
  } catch (error) {
    return null;
  }
}
