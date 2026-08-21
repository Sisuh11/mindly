import io
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors

def gerar_cronograma_pdf(semanas: int, area_foco: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=30, leftMargin=30, topMargin=30, bottomMargin=18)
    
    styles = getSampleStyleSheet()
    title_style = styles['Heading1']
    title_style.alignment = 1 # Center
    
    elements = []
    
    # Title
    elements.append(Paragraph(f"Cronograma de Estudos - {semanas} Semanas", title_style))
    if area_foco != "todas":
        elements.append(Paragraph(f"Foco Principal: {area_foco}", styles['Normal']))
    elements.append(Spacer(1, 20))
    
    # Generate schedule based on weeks
    materias_base = ["Matemática", "Natureza", "Linguagens", "Humanas", "Redação"]
    
    if area_foco == "exatas":
        materias_base = ["Matemática", "Natureza", "Natureza", "Matemática", "Redação"]
    elif area_foco == "humanas":
        materias_base = ["Humanas", "Linguagens", "Humanas", "Redação", "Matemática"]
        
    for semana in range(1, semanas + 1):
        elements.append(Paragraph(f"Semana {semana}", styles['Heading2']))
        
        data = [
            ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"],
            [materias_base[0], materias_base[1], materias_base[2], materias_base[3], materias_base[4], "Revisão Geral"],
            ["Teoria + 10q", "Teoria + 10q", "Teoria + 10q", "Teoria + 10q", "Prática 2h", "Simulado Base"]
        ]
        
        t = Table(data, colWidths=[90, 90, 90, 90, 90, 90])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#2196F3")),
            ('TEXTCOLOR', (0,0), (-1,0), colors.whitesmoke),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,0), 12),
            ('BOTTOMPADDING', (0,0), (-1,0), 12),
            ('BACKGROUND', (0,1), (-1,1), colors.HexColor("#e3f2fd")),
            ('GRID', (0,0), (-1,-1), 1, colors.black),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ]))
        
        elements.append(t)
        elements.append(Spacer(1, 20))

    # Footer
    elements.append(Paragraph("Gerado por Mindly - Plataforma de Estudos", styles['Normal']))

    doc.build(elements)
    
    pdf = buffer.getvalue()
    buffer.close()
    return pdf
