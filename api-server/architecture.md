```mermaid
graph TD
    classDef entry fill:#fff2cc,stroke:#d6b656,stroke-width:2px,color:#000;
    classDef queue fill:#dae8fc,stroke:#6c8ebf,stroke-width:2px,color:#000;
    classDef ai fill:#e1d5e7,stroke:#9673a6,stroke-width:2px,color:#000;
    classDef logic fill:#d5e8d4,stroke:#82b366,stroke-width:2px,color:#000;
    classDef pause fill:#f8cecc,stroke:#b85450,stroke-width:2px,color:#000;
    classDef db fill:#eeeeee,stroke:#36393d,stroke-width:2px,color:#000;

    WH1(["📥 POST /api/webhook/odoo<br>(Có Ticket Mới)"]):::entry
    Q{"⚙️ P-Queue<br>(Xử lý song song)"}:::queue
    
    WH1 --> Q
    
    subgraph "🤖 AI Agent (LangGraph Pipeline)"
        Node1["1️⃣ Node Crawl<br>(Tải nội dung từ Odoo)"]:::logic
        Node2["2️⃣ Node Analyze<br>(AI phân tích)"]:::ai
        
        C1{"Phân bổ tiền?"}
        Node3["3️⃣ Node Auto-Allocation<br>(Tự chạy không cần hỏi)"]:::logic
        
        C2{"Có gửi Email?"}
        Node4["4️⃣ Node Review<br>(Dừng & Tắt luồng)"]:::pause
        Node5["5️⃣ Node Execute<br>(Gửi Email Odoo)"]:::logic
        
        Done(("Kết thúc")):::db

        Node1 --> Node2
        Node2 --> C1
        
        C1 -- Cần --> Node3
        C1 -- Không --> C2
        Node3 --> C2
        
        C2 -- Có Template --> Node4
        C2 -- Không --> Done
        Node4 -. "Tạm dừng" .-> Node5
        Node5 --> Done
    end

    Q ==>|Kích hoạt| Node1
    
    WH2(["👤 POST /api/webhook/approve<br>(Ra lệnh gửi mail)"]):::entry
    DB[("💽 MongoDB<br>(Lưu trữ trạng thái)")]:::db
    
    Node4 ==>|Freeze| DB
    WH2 ==>|Đọc trạng thái cũ| DB
    DB ==>|Resume| Node5
```
