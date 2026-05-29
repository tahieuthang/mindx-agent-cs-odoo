export interface MockFixture {
  id: number;
  name: string;
  description: string;
  partner_id: [number, string] | false;
  crmLeadId?: string;
  studentContext?: string;
  order?: {
    payments: Array<{ id: string; amount: number; status: string }>;
    productItemIds: string[];
    productItemPrices: number[];
    remaining: number;
  };
}

export const FAKE_TICKETS: MockFixture[] = [
  {
    id: 3990,
    name: "Lỗi enroll học viên (#03990)",
    description: "Giai đoạn: Đang chờ<br>Báo cáo về<br>06/05/2026 15:52<br>Dear Team Tech,<br><br>Hiện BU có HV Trần Khánh Hà +84949135666. BU đã fix học phí (HV nhận chuyển nhượng của chị gái). Nhờ Team mở slot enroll cho HV vào lớp HDT-XART-VAI17.<br><br>BU xin cảm ơn,<br><br>Trân trọng,<br><br>BU HDT",
    partner_id: [100, "BU HDT"],
    crmLeadId: "mock-lead-84949135666",
    studentContext: "LMS Class: HDT-XART-VAI17, Status: Active, Progress: 8/12 modules",
    order: {
      payments: [
        { id: "mock-payment-3990-1", amount: 5000000, status: "SUCCESS" }
      ],
      productItemIds: ["mock-product-item-3990"],
      productItemPrices: [5000000],
      remaining: 0
    }
  },
  {
    id: 3970,
    name: "ĐỔI LỊCH HỌC TRÊN LMS (#03970)",
    description: "Giai đoạn: Đang chờ<br>Báo cáo về<br>06/05/2026 10:26<br>Dear Tech,<br><br>Lớp ONL-XART-VCA91 có lịch khai giảng ngày 09/05/2026. Tuy nhiên PH có nhờ dời ngày khai giảng 16/05/2026 vì các bé vẫn còn đang trong quá trình thi học kỳ. BU đã set lịch ngày 09/05/2026, nhờ Tech đổi lại lịch 16/05/2026 giúp BU.<br><br>Trân trọng!",
    partner_id: [101, "BU HDT"],
    studentContext: "LMS Class: ONL-XART-VCA91, Status: Enrolled, Progress: 0/24 modules"
  },
  {
    id: 3839,
    name: "18+PNL | Lead lỗi upsale 84903001581 (#03839)",
    description: "Giai đoạn: Đang chờ<br>Báo cáo về<br>29/04/2026 15:25<br>https://crm.mindx.edu.vn/leads?screenActiveTab=%22ALL%22&id=%226970ebf5778f04001c17ef7d%22&action=%22detail%22&detailActiveTab=%22ORDER%22<br><br>Lead không thao tác upsale được<br><br>LMS hiển thị HV đang trong lớp (TC-AD4E132)<br><br>Nhờ team thao tác upsale từ Khoá học K18 Phân tích dữ liệu cơ bản 2 tháng (Data for Everyone) 2025<br><br>lên Product: ADT18-0007 Lộ trình K18 X-Data 8 tháng (6/2025)",
    partner_id: [102, "18+PNL"],
    crmLeadId: "6970ebf5778f04001c17ef7d",
    studentContext: "LMS Class: TC-AD4E132, Status: Learning, Progress: 15/20 modules"
  },
  {
    id: 4686,
    name: "HỌC VIÊN KHÔNG ĐIỂM DANH ĐƯỢC TRONG LỚP (#04686)",
    description: "Giai đoạn: Chờ thông tin<br>Báo cáo về<br>27/05/2026 16:16<br>Dear team Tech,<br><br>Nhờ team kiểm tra lại giúp BU học viên Lâm Quốc Kiệt 84972879596 lớp TL-XART-KAA02 buổi 14 học viên vắng tuy nhiên vẫn còn ở lớp và không withraw ra khỏi lớp. Trong thời gian này BU làm chuyển nhượng học phần còn lại của bé sang coding. Bé vẫn sẽ hoàn thành khoá ở lớp TL-XART-KAA02 tuy nhiên BU kiểm tra thì buổi 14 học viên không có trong lớp và không điểm danh được<br><br>Nhờ team kiểm tra lại giúp BU<br><br>BU xin cám ơn",
    partner_id: [103, "BU XART"],
    crmLeadId: "mock-lead-84972879596",
    studentContext: "LMS Class: TL-XART-KAA02, Status: Learning, Progress: 13/14 sessions"
  }
];

export function getFakeTicketById(id: number): MockFixture | undefined {
  return FAKE_TICKETS.find(ticket => ticket.id === id);
}

export function getAllFakeTickets(): MockFixture[] {
  return FAKE_TICKETS;
}
