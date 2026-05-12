import { buildHeaders, readCrmToken } from "./allocation.js";
import axios from "axios";

const endpoint = "https://gate-way.mindx.edu.vn/crm-api/graphql";
const REQUEST_TIMEOUT_MS = parseInt(process.env.REQUEST_TIMEOUT_MS || "30000", 10);
const GET_LEAD_ID = `
  query Lead_getList($query: QueryLeadsInput) {
    Lead_getList(query: $query) {
      data {
        id
      }
    }
  }
`;

/**
 * Fetch CRM Lead ID by Phone Number using GraphQL API v2.
 * @param crmToken — optional override; defaults to CRM_TOKEN from the environment
 */
export async function getLeadIdByPhone(
  phoneNumber: string,
  crmToken?: string
): Promise<string | null> {
  const token = crmToken ?? readCrmToken();

  const response = await axios.post(
    endpoint,
    { operationName: "Lead_getList", query: GET_LEAD_ID, variables: { query: { phoneNumber } } },
    { headers: buildHeaders(token, "v2"), timeout: REQUEST_TIMEOUT_MS }
  );

  const result = response.data;
  if (result.errors) {
    throw new Error(`GraphQL error: ${JSON.stringify(result.errors)}`);
  }

  const leads = result.data?.Lead_getList?.data;
  if (!leads || leads.length === 0) {
    console.log(`Lead not found for phoneNumber: ${phoneNumber}`);
    return null;
  }

  return leads[0].id;
}