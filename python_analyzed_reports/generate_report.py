import json
import pandas as pd
from datetime import datetime, timedelta, timezone

def main():
    # Current time
    current_time = datetime.now(timezone.utc)
    
    # File paths
    import os
    base_dir = '/home/tkstung104/Code/mindx-agent-cs-hybrid/mindx-agent-cs-odoo'
    input_file = os.path.join(base_dir, 'logs/trend_analysis.jsonl')
    output_file = os.path.join(base_dir, 'python_analyzed_reports/reports', f"report_{current_time.strftime('%d_%m_%Y')}.xlsx")
    os.makedirs(os.path.dirname(output_file), exist_ok=True)

    # Load data
    data = []
    with open(input_file, 'r', encoding='utf-8') as f:
        for line in f:
            if line.strip():
                data.append(json.loads(line))

    # Calculate date range (7 days ago from current time)
    seven_days_ago = current_time - timedelta(days=7)

    # Filter data and count tags
    tag_counts = {}
    for item in data:
        try:
            item_time_str = item.get('time')
            if item_time_str:
                item_time = datetime.fromisoformat(item_time_str.replace('Z', '+00:00'))
                if item_time >= seven_days_ago:
                    for tag in item.get('tags', []):
                        tag_counts[tag] = tag_counts.get(tag, 0) + 1
        except Exception as e:
            print(f"Error parsing date {item.get('time')}: {e}")

    # Convert to DataFrame
    df = pd.DataFrame(list(tag_counts.items()), columns=['Category', 'Quantity'])
    df = df.sort_values(by='Quantity', ascending=False)

    # Tùy chỉnh dữ liệu cho biểu đồ: Gom các lỗi xuất hiện <= 5 lần thành 'Các lỗi khác (<=5 lần)'
    df_chart = df.copy()
    df_chart.loc[df_chart['Quantity'] <= 5, 'Category'] = 'Others'
    df_chart = df_chart.groupby('Category', as_index=False).sum().sort_values(by='Quantity', ascending=False)

    # Write to Excel with a Pie chart
    writer = pd.ExcelWriter(output_file, engine='xlsxwriter')
    # Bảng dữ liệu gốc hiển thị tất cả
    df.to_excel(writer, index=False, sheet_name='Report', startcol=0)
    # Bảng dữ liệu dành riêng cho biểu đồ (ẩn đi)
    df_chart.to_excel(writer, index=False, sheet_name='Report', startcol=6)

    workbook = writer.book
    worksheet = writer.sheets['Report']

    # Set column width for better readability
    worksheet.set_column('A:A', 40)
    worksheet.set_column('B:B', 15)
    # Ẩn cột G và H chứa dữ liệu cho biểu đồ
    worksheet.set_column('G:H', None, None, {'hidden': True})

    # Create a pie chart
    chart = workbook.add_chart({'type': 'pie'})

    # Configure the series
    max_row_chart = len(df_chart)
    if max_row_chart > 0:
        chart.add_series({
            'name': 'Tỉ lệ các loại lỗi',
            'categories': ['Report', 1, 6, max_row_chart, 6],
            'values':     ['Report', 1, 7, max_row_chart, 7],
            'data_labels': {
                'percentage': True
            }
        })

        # Add a title
        chart.set_title({'name': 'Distribution of ticket categories in the last 7 days'})

        # Xóa viền của biểu đồ nếu muốn đẹp hơn
        chart.set_chartarea({'border': {'none': True}})

        # Insert the chart into the worksheet
        worksheet.insert_chart('D2', chart)

    writer.close()
    print(f"Successfully created the report: {output_file}")

if __name__ == "__main__":
    main()
