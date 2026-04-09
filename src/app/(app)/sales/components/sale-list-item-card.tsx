
"use client";

import * as React from "react";
import jsPDF from 'jspdf';
import logoPicotelariaStatic from '@/app/logo_picotelaria.png';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Hash,
  User,
  CalendarDays,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Truck,
  Loader2,
  ShoppingCartIcon,
  FileText,
} from "lucide-react";
import { format, parseISO, isValid } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Sale } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";

interface SaleListItemCardProps {
  sale: Sale;
  onEdit: () => void;
  onDelete: () => void;
  disabled?: boolean;
}

const formatCurrency = (value?: number) => {
  if (value === undefined || value === null) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

const getBase64Image = (imgSrc: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new (window as any).Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const dataURL = canvas.toDataURL('image/png');
      resolve(dataURL);
    };
    img.onerror = (error) => {
      console.error("Error loading image for PDF:", error);
      reject(new Error('Failed to load image for PDF conversion. Check console for details.'));
    };
    img.src = imgSrc;
  });
};

const generatePdfBlob = async (sale: Sale): Promise<Blob> => {
    const logoBase64 = await getBase64Image(logoPicotelariaStatic.src);
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageHeight = doc.internal.pageSize.getHeight();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 10;
    let currentY = margin;

    const saleDateFormatted = format(typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate, "dd/MM/yy HH:mm", { locale: ptBR });
    const deliveryDatePlannedFormatted = format(typeof sale.deliveryDate === 'string' ? parseISO(sale.deliveryDate) : sale.deliveryDate, "dd/MM/yy", { locale: ptBR });
    
    // Header Logo
    const headerLogoWidth = 50;
    const headerLogoHeight = (logoPicotelariaStatic.height / logoPicotelariaStatic.width) * headerLogoWidth;
    const headerLogoX = (pageWidth - headerLogoWidth) / 2;
    doc.addImage(logoBase64, 'PNG', headerLogoX, currentY, headerLogoWidth, headerLogoHeight);
    currentY += headerLogoHeight + 10;

    // Title
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("Comprovante de Venda", pageWidth / 2, currentY, { align: 'center' });
    currentY += 10;
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text(`Pedido #${sale.saleCode}`, margin, currentY);
    currentY += 7;
    doc.text(`Data da Venda: ${saleDateFormatted}`, margin, currentY);
    currentY += 7;
    doc.text(`Cliente: ${sale.customerName || 'N/A'}`, margin, currentY);
    currentY += 7;
    if(sale.customerAddress){
      doc.text(`Endereço: ${sale.customerAddress}`, margin, currentY);
      currentY += 7;
    }
    doc.text(`Previsão de Entrega: ${deliveryDatePlannedFormatted}`, margin, currentY);
    currentY += 10;
    doc.setFont("helvetica", "bold");
    doc.text("Itens do Pedido:", margin, currentY);
    currentY += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    sale.items.forEach(item => {
      if (currentY > pageHeight - margin - 20) {
        doc.addPage();
        currentY = margin;
      }
      const itemText = `${item.quantity}x ${item.productName || 'Produto'} - ${formatCurrency(item.unitPrice)} (Un.) = ${formatCurrency(item.totalPrice)}`;
      doc.text(itemText, margin + 5, currentY);
      currentY += 6;
    });
    currentY += 5;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(`Total do Pedido: ${formatCurrency(sale.totalAmount)}`, margin, currentY, { align: 'left' });
    currentY += 10;
    if (sale.description) {
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("Observações:", margin, currentY);
      currentY += 5;
      doc.setFont("helvetica", "normal");
      const splitDescription = doc.splitTextToSize(sale.description, pageWidth - margin * 2);
      doc.text(splitDescription, margin, currentY);
      currentY += (splitDescription.length * 4) + 5;
    }
    currentY += 25;
    if (currentY > pageHeight - 40) {
      doc.addPage();
      currentY = margin;
    }
    const signatureLineY = currentY;
    doc.line(margin + 30, signatureLineY, pageWidth - margin - 30, signatureLineY);
    currentY += 6;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("CPF: 37099947800", pageWidth / 2, currentY, { align: 'center' });
    currentY += 5;
    doc.text("RAPHAELA FONSECA GONÇALVES", pageWidth / 2, currentY, { align: 'center' });
    const addFooter = () => {
      const footerLogoWidth = 15;
      const footerLogoHeight = (logoPicotelariaStatic.height / logoPicotelariaStatic.width) * footerLogoWidth;
      const footerY = pageHeight - margin - footerLogoHeight;
      doc.addImage(logoBase64, 'PNG', margin, footerY, footerLogoWidth, footerLogoHeight);
      doc.setFontSize(8);
      doc.text("Picotelaria Papelaria Personalizada", margin + footerLogoWidth + 3, footerY + (footerLogoHeight / 2) + 2);
    };
    const pageCount = doc.getNumberOfPages();
    for(let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      addFooter();
    }

    return doc.output('blob');
};


export function SaleListItemCard({ sale, onEdit, onDelete, disabled }: SaleListItemCardProps) {
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = React.useState(false);
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);


  const formatDate = (date: string | Date | null | undefined, includeTime: boolean = true): string => {
      if (!date) return "Data Inválida";
      const dateObj = typeof date === 'string' ? parseISO(date) : date;
      if (!isValid(dateObj)) return "Data Inválida";
      const formatString = includeTime ? "dd/MM/yy HH:mm" : "dd/MM/yy";
      return format(dateObj, formatString, { locale: ptBR });
  };

  const saleDateFormatted = formatDate(sale.saleDate);
  const deliveryDatePlannedFormatted = formatDate(sale.deliveryDate, false);
  const actualDeliveryDateFormatted = sale.actualDeliveryDate ? formatDate(sale.actualDeliveryDate, true) : null;

  const handlePdfAction = async (action: 'download' | 'share') => {
    setIsProcessing(true);
    toast({ title: "Gerando PDF...", description: "Por favor, aguarde." });

    try {
      const pdfBlob = await generatePdfBlob(sale);
      const pdfFile = new File([pdfBlob], `comprovante_venda_${sale.saleCode}.pdf`, { type: 'application/pdf' });

      if (action === 'download') {
        const url = URL.createObjectURL(pdfBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `comprovante_venda_${sale.saleCode}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast({ title: "PDF Gerado!", description: "O download do comprovante foi iniciado." });
      } else if (action === 'share') {
        if (isMobile && navigator.share && navigator.canShare({ files: [pdfFile] })) {
          // Mobile: Use native share API for better integration
          const text = `Olá, ${sale.customerName}! Segue o comprovante do seu pedido #${sale.saleCode}. Agradecemos a preferência!`;
          await navigator.share({
            files: [pdfFile],
            title: `Comprovante Pedido ${sale.saleCode}`,
            text: text,
          });
          toast({ title: "Compartilhamento iniciado", description: "Escolha o contato para enviar o comprovante." });
        } else if (sale.customerPhone) {
          // Desktop or mobile without share API: Fallback to WhatsApp Web link
          const cleanPhone = sale.customerPhone.replace(/\D/g, '');
          const message = encodeURIComponent(`Olá, ${sale.customerName}! Segue o comprovante do seu pedido #${sale.saleCode}. Agradecemos a preferência!`);
          window.open(`https://wa.me/55${cleanPhone}?text=${message}`, '_blank');
          toast({ title: "Abrindo WhatsApp", description: "Por favor, anexe o PDF baixado manualmente na conversa." });
          // Inicia o download para o usuário anexar
          await handlePdfAction('download');
        } else {
          toast({ title: "Não é possível compartilhar", description: "O cliente não tem telefone cadastrado para abrir o WhatsApp.", variant: "destructive" });
        }
      }
    } catch (error: any) {
      console.error("Erro ao gerar/compartilhar PDF:", error);
      toast({
        title: "Erro no PDF",
        description: error.message || "Não foi possível processar o PDF.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="border border-[#303030] shadow-md flex flex-col h-full">
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <CardTitle className="font-headline text-lg flex items-center text-primary">
            <Hash className="h-4 w-4 mr-1.5" /> Venda {sale.saleCode}
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handlePdfAction('share')}
              aria-label={`Compartilhar venda ${sale.saleCode} no WhatsApp`}
              disabled={disabled || isProcessing}
              className="h-7 w-7 text-green-600 hover:text-green-700"
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <WhatsAppIcon className="h-5 w-5" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handlePdfAction('download')}
              aria-label={`Exportar PDF da venda ${sale.saleCode}`}
              disabled={disabled || isProcessing}
              className="h-7 w-7"
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onEdit}
              aria-label={`Editar venda ${sale.saleCode}`}
              disabled={disabled || isProcessing}
              className="h-7 w-7"
            >
              <Edit2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onDelete}
              className="text-destructive hover:text-destructive h-7 w-7"
              aria-label={`Excluir venda ${sale.saleCode}`}
              disabled={disabled || isProcessing}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <CardDescription className="text-xs text-muted-foreground pt-1">
          Registrada em: {saleDateFormatted}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm flex-grow pb-3">
        <div className="flex items-center">
          <User className="h-4 w-4 mr-2 text-muted-foreground shrink-0" />
          <span className="font-medium truncate" title={sale.customerName}>{sale.customerName || "Cliente não informado"}</span>
        </div>
        
        <div className="flex items-center">
           <Truck className="h-4 w-4 mr-2 text-muted-foreground shrink-0" />
           <span>
            Entrega: <span className="font-medium">{deliveryDatePlannedFormatted}</span>
            {sale.isDelivered
              ? actualDeliveryDateFormatted
                ? <span className="ml-1 text-xs text-green-600">(Realizada em {actualDeliveryDateFormatted})</span>
                : <span className="ml-1 text-xs text-green-600">(Realizada)</span>
              : <span className="ml-1 text-xs text-amber-600">(Pendente)</span>
            }
          </span>
        </div>
        
        <div className="flex items-start mt-2">
          <ShoppingCartIcon className="h-4 w-4 mr-2 text-muted-foreground shrink-0 mt-0.5" />
          <div>
            <span className="font-medium text-muted-foreground">Itens:</span>
            {sale.items && sale.items.length > 0 ? (
              <ScrollArea className="max-h-20 w-full mt-1">
                <ul className="list-disc list-inside pl-2 text-xs space-y-0.5 text-foreground">
                  {sale.items.map((item, index) => (
                    <li key={`${item.productId}-${index}`} className="truncate" title={`${item.quantity}x ${item.productName || "Produto"}`}>
                      {item.quantity}x {item.productName || "Produto"}
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            ) : (
              <p className="text-xs text-muted-foreground ml-1">Nenhum item.</p>
            )}
          </div>
        </div>

        {sale.description && (
          <p className="text-xs text-muted-foreground pt-1 border-t border-dashed mt-2">
            <span className="font-semibold">Obs:</span> {sale.description}
          </p>
        )}
      </CardContent>
      <CardFooter className="flex-col items-start gap-2 pt-3 border-t border-[#303030]">
        <div className="flex justify-between w-full items-center">
            <div className="flex gap-2 flex-wrap">
            {sale.isPaid ? (
                <Badge variant="default" className="bg-green-600 hover:bg-green-700 text-xs">
                <CheckCircle2 className="h-3 w-3 mr-1" /> Pago
                </Badge>
            ) : (
                <Badge variant="destructive" className="bg-[#b84f4f] hover:bg-[#b84f4f]/90 text-xs">
                <AlertCircle className="h-3 w-3 mr-1" /> Pagamento Pendente
                </Badge>
            )}
            {sale.isDelivered ? (
                <Badge variant="default" className="bg-blue-600 hover:bg-blue-700 text-xs">
                <CheckCircle2 className="h-3 w-3 mr-1" /> Entrega Realizada
                </Badge>
            ) : (
                <Badge variant="outline" className="text-xs border-[#303030] text-[#303030]">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" /> Entrega Pendente
                </Badge>
            )}
            </div>
            <div className="text-right">
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-lg font-semibold text-foreground">{formatCurrency(sale.totalAmount)}</p>
            </div>
        </div>
      </CardFooter>
    </Card>
  );
}

    

    