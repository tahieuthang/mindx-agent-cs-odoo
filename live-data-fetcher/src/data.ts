export interface OdooTicket {
  id: number;
  name: string;
  description: string;
  partner_id: [number, string] | false;
}

export const FAKE_TICKETS: OdooTicket[] = [
  {
    id: 3990,
    name: "Lỗi enroll học viên (#03990)",
    description: "Giai đoạn: Đang chờ<br>Báo cáo về<br>06/05/2026 15:52<br>Dear Team Tech,<br><br>Hiện BU có HV Trần Khánh Hà +84949135666. BU đã fix học phí (HV nhận chuyển nhượng của chị gái). Nhờ Team mở slot enroll cho HV vào lớp HDT-XART-VAI17.<br><br>BU xin cảm ơn,<br><br>Trân trọng,<br><br>BU HDT",
    partner_id: [100, "BU HDT"],
  },
  {
    id: 3970,
    name: "ĐỔI LỊCH HỌC TRÊN LMS (#03970)",
    description: "Giai đoạn: Đang chờ<br>Báo cáo về<br>06/05/2026 10:26<br>Dear Tech,<br><br>Lớp ONL-XART-VCA91 có lịch khai giảng ngày 09/05/2026. Tuy nhiên PH có nhờ dời ngày khai giảng 16/05/2026 vì các bé vẫn còn đang trong quá trình thi học kỳ. BU đã set lịch ngày 09/05/2026, nhờ Tech đổi lại lịch 16/05/2026 giúp BU.<br><br>Trân trọng!",
    partner_id: [101, "BU HDT"],
  },
  {
    id: 3839,
    name: "18+PNL | Lead lỗi upsale 84903001581 (#03839)",
    description: "Giai đoạn: Đang chờ<br>Báo cáo về<br>29/04/2026 15:25<br>https://crm.mindx.edu.vn/leads?screenActiveTab=%22ALL%22&id=%226970ebf5778f04001c17ef7d%22&action=%22detail%22&detailActiveTab=%22ORDER%22<br><br>Lead không thao tác upsale được<br><br>LMS hiển thị HV đang trong lớp (TC-AD4E132)<br><br>Nhờ team thao tác upsale từ Khoá học K18 Phân tích dữ liệu cơ bản 2 tháng (Data for Everyone) 2025<br><br>lên Product: ADT18-0007 Lộ trình K18 X-Data 8 tháng (6/2025)",
    partner_id: [102, "18+PNL"],
  }
];

export function getFakeTicketById(id: number): OdooTicket | undefined {
  return FAKE_TICKETS.find(ticket => ticket.id === id);
}

export function getAllFakeTickets(): OdooTicket[] {
  return FAKE_TICKETS;
}
