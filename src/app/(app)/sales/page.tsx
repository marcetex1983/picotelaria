
"use client";

import * as React from "react";
import { PlusCircle, Edit2, Trash2, Loader2, CalendarIcon as CalendarIconLucide, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { useToast } from "@/hooks/use-toast";
import type { Customer, Product, Sale, SaleProductItem } from "@/lib/types";
import type { SaleFormData } from "@/lib/schemas";
import { SaleForm } from "./components/sale-form";
import { SaleListItemCard } from "./components/sale-list-item-card";
import {
  format,
  parseISO,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  isWithinInterval,
  isValid,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query, orderBy, Timestamp } from "firebase/firestore";
import { Input } from "@/components/ui/input";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label"; 
import { cn } from "@/lib/utils";
import jsPDF from 'jspdf';
import logoPicotelariaStatic from '@/app/logo_picotelaria.png'; 
import type { DateRange } from "react-day-picker";
import { addSystemLog } from "@/lib/system-log";

function generateSaleCode(length: number = 5): string {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  const charactersLength = characters.length;
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
  }
  return result;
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
      reject(new Error('Failed to load image for PDF conversion.'));
    };
    img.src = imgSrc;
  });
};


type PeriodFilter = "today" | "week" | "month" | "year";

export default function SalesPage() {
  const [sales, setSales] = React.useState<Sale[]>([]);
  const [customers, setCustomers] = React.useState<Customer[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isDataLoading, setIsDataLoading] = React.useState(true);

  const [isSaleFormOpen, setIsSaleFormOpen] = React.useState(false);
  const [editingSale, setEditingSale] = React.useState<Sale | null>(null);

  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] = React.useState(false);
  const [saleToDelete, setSaleToDelete] = React.useState<Sale | null>(null);

  const [isCancelConfirmationOpen, setIsCancelConfirmationOpen] = React.useState(false);

  const [searchTerm, setSearchTerm] = React.useState("");
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(undefined);
  const [activePeriodFilter, setActivePeriodFilter] = React.useState<PeriodFilter | null>(null);

  const [selectedCustomerIdForReport, setSelectedCustomerIdForReport] = React.useState<string | undefined>(undefined);
  const [selectedDateRangeForReport, setSelectedDateRangeForReport] = React.useState<DateRange | undefined>(undefined);
  const [isGeneratingCustomerReportPdf, setIsGeneratingCustomerReportPdf] = React.useState(false);

  const { toast } = useToast();
  const [currentUsername, setCurrentUsername] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const username = localStorage.getItem('picotelaria_username');
      setCurrentUsername(username);
    }
  }, []);

  const fetchSales = React.useCallback(async () => {
    if (!db) {
      setIsLoading(false);
      setSales([]);
      return;
    }
    setIsLoading(true);
    try {
      const salesCollectionRef = collection(db, "sales");
      const q = query(salesCollectionRef, orderBy("saleDate", "desc"));
      const data = await getDocs(q);
      const fetchedSales: Sale[] = data.docs.map((docSnapshot) => {
        const docData = docSnapshot.data();
        return {
          ...docData,
          id: docSnapshot.id,
          saleDate: (docData.saleDate as Timestamp)?.toDate ? (docData.saleDate as Timestamp).toDate() : docData.saleDate,
          paymentDate: (docData.paymentDate as Timestamp)?.toDate ? (docData.paymentDate as Timestamp).toDate() : docData.paymentDate,
          deliveryDate: (docData.deliveryDate as Timestamp)?.toDate ? (docData.deliveryDate as Timestamp).toDate() : docData.deliveryDate,
          actualDeliveryDate: (docData.actualDeliveryDate as Timestamp)?.toDate ? (docData.actualDeliveryDate as Timestamp).toDate() : docData.actualDeliveryDate,
        } as Sale;
      });
      setSales(fetchedSales);
    } catch (error) {
      console.error("Erro ao buscar vendas:", error);
      toast({ title: "Erro ao buscar vendas", variant: "destructive" });
      setSales([]);
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const fetchCustomersAndProducts = React.useCallback(async () => {
    if (!db) {
      setIsDataLoading(false);
      setCustomers([]);
      setProducts([]);
      return;
    }
    setIsDataLoading(true);
    try {
      const customersCollectionRef = collection(db, "customers");
      const productsCollectionRef = collection(db, "products");

      const customersQuery = query(customersCollectionRef, orderBy("name"));
      const customersData = await getDocs(customersQuery);
      setCustomers(customersData.docs.map(doc => ({ ...doc.data(), id: doc.id } as Customer)));

      const productsQuery = query(productsCollectionRef, orderBy("name"));
      const productsData = await getDocs(productsQuery);
      setProducts(productsData.docs.map(doc => ({ ...doc.data(), id: doc.id } as Product)));
    } catch (error) {
      console.error("Erro ao buscar clientes ou produtos:", error);
      toast({ title: "Erro ao carregar dados auxiliares", description: "Não foi possível carregar clientes e produtos.", variant: "destructive" });
      setCustomers([]);
      setProducts([]);
    } finally {
      setIsDataLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    if (!db) {
        toast({ title: "Erro de Configuração do Firebase", description: "Firestore não disponível. Verifique as configurações.", variant: "destructive" });
        setIsLoading(false);
        setIsDataLoading(false);
        setSales([]);
        setCustomers([]);
        setProducts([]);
        return;
    }
    fetchSales();
    fetchCustomersAndProducts();
  }, [fetchSales, fetchCustomersAndProducts, toast]);

  const handlePeriodFilterClick = (period: PeriodFilter) => {
    setActivePeriodFilter(period);
    setSelectedDate(undefined);
  };

  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDate(date);
    setActivePeriodFilter(null);
  };

  const filteredSales = React.useMemo(() => {
    // Create a copy to avoid modifying the original state array, and ensure descending order.
    const sortedSales = [...sales].sort((a, b) => {
        const dateA = a.saleDate ? (typeof a.saleDate === 'string' ? parseISO(a.saleDate) : a.saleDate).getTime() : 0;
        const dateB = b.saleDate ? (typeof b.saleDate === 'string' ? parseISO(b.saleDate) : b.saleDate).getTime() : 0;
        return dateB - dateA; // Sort descending
    });

    return sortedSales.filter((sale) => {
      const searchTermLower = searchTerm.toLowerCase();
      const matchesSearchTerm =
        searchTerm === "" ||
        sale.saleCode.toLowerCase().includes(searchTermLower) ||
        (sale.customerName && sale.customerName.toLowerCase().includes(searchTermLower));

      let matchesDate = true;
      if (!sale.saleDate) {
         matchesDate = false; 
      } else {
        const saleDateObj = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
        if (!isValid(saleDateObj)) {
            matchesDate = false;
        } else {
            if (activePeriodFilter) {
            const now = new Date();
            let startDate: Date, endDate: Date;
            switch (activePeriodFilter) {
                case "today":
                startDate = startOfDay(now);
                endDate = endOfDay(now);
                break;
                case "week":
                startDate = startOfWeek(now, { locale: ptBR });
                endDate = endOfWeek(now, { locale: ptBR });
                break;
                case "month":
                startDate = startOfMonth(now);
                endDate = endOfMonth(now);
                break;
                case "year":
                startDate = startOfYear(now);
                endDate = endOfYear(now);
                break;
                default:
                startDate = now;
                endDate = now;
            }
            matchesDate = isWithinInterval(saleDateObj, { start: startDate, end: endDate });
            } else if (selectedDate) {
            matchesDate = isWithinInterval(saleDateObj, { start: startOfDay(selectedDate), end: endOfDay(selectedDate) });
            }
        }
      }
      return matchesSearchTerm && matchesDate;
    });
  }, [sales, searchTerm, selectedDate, activePeriodFilter]);

  const handleOpenCreateSaleForm = () => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    if (isDataLoading) {
      toast({ title: "Aguarde", description: "Carregando dados de clientes e produtos..." });
      return;
    }
     if (customers.length === 0 || products.length === 0) {
      toast({ title: "Dados Incompletos", description: "É necessário cadastrar clientes e produtos antes de registrar uma venda.", variant: "destructive" });
      return;
    }
    setEditingSale(null);
    setIsSaleFormOpen(true);
  };

  const handleOpenEditSaleForm = (sale: Sale) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    if (isDataLoading) {
      toast({ title: "Aguarde", description: "Carregando dados de clientes e produtos..." });
      return;
    }
    setEditingSale(sale);
    setIsSaleFormOpen(true);
  };

  const handleOpenDeleteConfirmation = (sale: Sale) => {
     if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setSaleToDelete(sale);
    setIsDeleteConfirmationOpen(true);
  };

  const handleConfirmDeleteSale = async () => {
    if (!db || !saleToDelete) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível ou venda não selecionada.", variant: "destructive" });
      setIsDeleteConfirmationOpen(false);
      return;
    }
    try {
      await deleteDoc(doc(db, "sales", saleToDelete.id));
      toast({ title: "Venda excluída!", description: `A venda ${saleToDelete.saleCode} foi removida.` });
      await addSystemLog(currentUsername, "Venda excluída", { saleId: saleToDelete.id, saleCode: saleToDelete.saleCode });
      fetchSales();
    } catch (error) {
      console.error("Erro ao excluir venda:", error);
      toast({ title: "Erro ao excluir venda", variant: "destructive" });
      await addSystemLog(currentUsername, "Falha ao excluir venda", { saleId: saleToDelete.id, saleCode: saleToDelete.saleCode, error: String(error) });
    } finally {
      setSaleToDelete(null);
      setIsDeleteConfirmationOpen(false);
    }
  };

  const handleSubmitSaleForm = async (formData: SaleFormData, totalAmountFromForm: number) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    const customer = customers.find(c => c.id === formData.customerId);
    if (!customer) {
      toast({ title: "Erro", description: "Cliente não encontrado.", variant: "destructive" });
      return;
    }

    const saleItems: SaleProductItem[] = formData.items.map(formItem => {
      const product = products.find(p => p.id === formItem.productId);
      return {
        productId: formItem.productId,
        productName: product?.name || "Produto Desconhecido",
        quantity: formItem.quantity,
        unitPrice: formItem.unitPrice,
        totalPrice: formItem.quantity * formItem.unitPrice,
      };
    });

    const finalTotalAmount = saleItems.reduce((sum, item) => sum + item.totalPrice, 0);
    const customerAddress = `${customer.address}, ${customer.number}${customer.complemento ? `, ${customer.complemento}` : ''} - ${customer.city}/${customer.state}`;

    try {
      const salesCollectionRef = collection(db, "sales");
      if (editingSale) {
        const saleDocRef = doc(db, "sales", editingSale.id);
        const updatedSaleData: Partial<Sale> = {
          customerId: formData.customerId,
          customerName: customer.name,
          customerAddress: customerAddress,
          customerPhone: customer.phone,
          items: saleItems,
          description: formData.description,
          totalAmount: finalTotalAmount,
          deliveryDate: formData.deliveryDate,
        };
        await updateDoc(saleDocRef, updatedSaleData as any);
        toast({ title: "Venda atualizada!", description: "Os dados da venda foram atualizados." });
      } else {
        const newSaleCode = generateSaleCode();
        const newSaleData: Omit<Sale, 'id'> = {
          saleCode: newSaleCode,
          customerId: formData.customerId,
          customerName: customer.name,
          customerAddress: customerAddress,
          customerPhone: customer.phone,
          items: saleItems,
          description: formData.description,
          totalAmount: finalTotalAmount,
          saleDate: new Date(),
          isPaid: false,
          paymentDate: null,
          isDelivered: false,
          deliveryDate: formData.deliveryDate,
          actualDeliveryDate: null,
        };
        await addDoc(salesCollectionRef, newSaleData as any);
        toast({ title: "Venda registrada!", description: "Nova venda cadastrada com sucesso." });
      }
      setIsSaleFormOpen(false);
      setEditingSale(null);
      fetchSales();
    } catch (error) {
      console.error("Erro ao salvar venda:", error);
      toast({
        title: "Erro ao salvar venda",
        description: `Não foi possível ${editingSale ? 'atualizar' : 'registrar'} a venda. Tente novamente.`,
        variant: "destructive",
      });
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedDate(undefined);
    setActivePeriodFilter(null);
  };

  const handleExportCustomerSalesReport = async () => {
    if (!selectedCustomerIdForReport || !selectedDateRangeForReport?.from || !selectedDateRangeForReport?.to) {
      toast({
        title: "Dados Incompletos",
        description: "Selecione um cliente e um período completo para gerar o relatório.",
        variant: "destructive",
      });
      return;
    }
    setIsGeneratingCustomerReportPdf(true);
    toast({ title: "Gerando Relatório PDF...", description: "Aguarde um momento." });

    const customer = customers.find(c => c.id === selectedCustomerIdForReport);
    if (!customer) {
      toast({ title: "Erro", description: "Cliente selecionado não encontrado.", variant: "destructive" });
      setIsGeneratingCustomerReportPdf(false);
      return;
    }

    const startDate = startOfDay(selectedDateRangeForReport.from);
    const endDate = endOfDay(selectedDateRangeForReport.to);

    const filteredCustomerSales = sales.filter(sale => {
      const saleDateObj = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
      return sale.customerId === selectedCustomerIdForReport &&
      isValid(saleDateObj) &&
      isWithinInterval(saleDateObj, { start: startDate, end: endDate })
    }).sort((a, b) => {
        const dateA = typeof a.saleDate === 'string' ? parseISO(a.saleDate) : a.saleDate;
        const dateB = typeof b.saleDate === 'string' ? parseISO(b.saleDate) : b.saleDate;
        return dateA.getTime() - dateB.getTime();
    });

    if (filteredCustomerSales.length === 0) {
      toast({ title: "Nenhuma Venda", description: `Nenhuma venda encontrada para ${customer.name} no período selecionado.`, variant: "default" });
      setIsGeneratingCustomerReportPdf(false);
      return;
    }

    try {
      const logoBase64 = await getBase64Image(logoPicotelariaStatic.src);
      const doc = new jsPDF('p', 'mm', 'a4');
      const pageHeight = doc.internal.pageSize.getHeight();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 10;
      let currentY = margin;
      const lineHeight = 7; 
      const smallLineHeight = 5;
      let pageNumber = 1;
      const columnWidths = { code: 25, date: 25, items: pageWidth - margin * 2 - 25 - 25 - 30, total: 30 };


      const addReportHeader = () => {
        currentY = margin; 
        const headerLogoWidth = 40;
        const headerLogoHeight = (logoPicotelariaStatic.height / logoPicotelariaStatic.width) * headerLogoWidth;
        doc.addImage(logoBase64, 'PNG', (pageWidth - headerLogoWidth) / 2, currentY, headerLogoWidth, headerLogoHeight);
        currentY += headerLogoHeight + 5;

        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.text("Relatório de Vendas por Cliente", pageWidth / 2, currentY, { align: 'center' });
        currentY += lineHeight * 1.5;

        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.text(`Cliente: ${customer.name}`, margin, currentY);
        currentY += lineHeight * 0.8;
        doc.text(`Período: ${format(startDate, "dd/MM/yyyy", { locale: ptBR })} a ${format(endDate, "dd/MM/yyyy", { locale: ptBR })}`, margin, currentY);
        currentY += lineHeight * 1.2;
      };
      
      let totalPages = 1; 
      const setTotalPages = () => {
        // @ts-ignore
        const totalPagesExp = '{totalPages}';
        for (let i = 1; i <= totalPages; i++) {
            doc.setPage(i);
            const pageStr = `Página ${i} de ${totalPagesExp}`;
            doc.setFontSize(8);
             doc.text(pageStr, pageWidth - margin - doc.getStringUnitWidth(pageStr) * doc.getFontSize() / doc.internal.scaleFactor, pageHeight - margin + 5);
        }
      };


      const addPageContentHeader = () => {
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        let xPos = margin;
        doc.text("Cód. Venda", xPos, currentY);
        xPos += columnWidths.code;
        doc.text("Data", xPos, currentY);
        xPos += columnWidths.date;
        doc.text("Itens", xPos, currentY);
        doc.text("Valor Total", pageWidth - margin, currentY, { align: 'right' });
        currentY += lineHeight * 0.7;
        doc.setLineWidth(0.2);
        doc.line(margin, currentY, pageWidth - margin, currentY);
        currentY += smallLineHeight;
        doc.setFont("helvetica", "normal");
      };
      
      const addPageStructure = () => {
        addReportHeader();
        addPageContentHeader();
      };

      const addFooterWithPagination = () => {
        const footerLogoWidth = 10;
        const footerLogoHeight = (logoPicotelariaStatic.height / logoPicotelariaStatic.width) * footerLogoWidth;
        const footerTextY = pageHeight - margin + 2;
        doc.addImage(logoBase64, 'PNG', margin, footerTextY - footerLogoHeight +1 , footerLogoWidth, footerLogoHeight);
        doc.setFontSize(8);
        doc.text("Picotelaria Papelaria Personalizada", margin + footerLogoWidth + 2, footerTextY + 1);
      };


      addPageStructure();
      let grandTotalAmount = 0;

      filteredCustomerSales.forEach((sale, index) => {
        grandTotalAmount += sale.totalAmount;
        const saleDateObj = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
        const saleDateStr = isValid(saleDateObj) ? format(saleDateObj, "dd/MM/yy", { locale: ptBR }) : "Inválida";
        
        let saleEntryHeight = lineHeight; 
        sale.items.forEach(item => {
            const itemText = `${item.quantity}x ${item.productName || 'Produto'}`;
            const splitItemText = doc.setFontSize(8).splitTextToSize(itemText, columnWidths.items - 2);
            saleEntryHeight += splitItemText.length * smallLineHeight;
        });

        if (sale.description) {
          doc.setFontSize(7);
          const obsText = `Obs: ${sale.description}`;
          const splitObsText = doc.splitTextToSize(obsText, columnWidths.items - 2);
          saleEntryHeight += splitObsText.length * (smallLineHeight - 1) + 2;
        }

        saleEntryHeight += smallLineHeight * 0.5;

        if (currentY + saleEntryHeight > pageHeight - margin - 10) { 
            addFooterWithPagination();
            doc.addPage();
            pageNumber++;
            addPageStructure();
        }

        doc.setFontSize(9);
        let xPos = margin;
        doc.text(sale.saleCode, xPos, currentY);
        xPos += columnWidths.code;
        doc.text(saleDateStr, xPos, currentY);
        
        let itemX = xPos + columnWidths.date;
        let tempItemY = currentY;

        sale.items.forEach(item => {
            doc.setFontSize(8);
            const itemText = `${item.quantity}x ${item.productName || 'Produto'}`;
            const splitItemText = doc.splitTextToSize(itemText, columnWidths.items - 2);
            doc.text(splitItemText, itemX, tempItemY);
            tempItemY += splitItemText.length * smallLineHeight;
        });

        if (sale.description) {
            tempItemY += 2;
            doc.setFontSize(7);
            doc.setTextColor(100, 100, 100);
            doc.setFont("helvetica", "italic");
            const obsText = `Obs: ${sale.description}`;
            const splitObsText = doc.splitTextToSize(obsText, columnWidths.items - 2);
            doc.text(splitObsText, itemX, tempItemY);
            tempItemY += splitObsText.length * (smallLineHeight - 1);
            doc.setFont("helvetica", "normal");
            doc.setTextColor(0, 0, 0);
        }
        
        doc.setFontSize(9);
        doc.text(formatCurrency(sale.totalAmount), pageWidth - margin, currentY, { align: 'right' });
        
        currentY = tempItemY > currentY ? tempItemY : currentY + lineHeight*0.7; 
        currentY += smallLineHeight * 0.5; 

        if (index < filteredCustomerSales.length - 1) {
          if (currentY + lineHeight > pageHeight - margin - 10) { 
            addFooterWithPagination();
            doc.addPage();
            pageNumber++;
            addPageStructure();
          }
          doc.setLineWidth(0.1);
          doc.line(margin, currentY, pageWidth - margin, currentY);
          currentY += smallLineHeight;
        }
      });
      
      if (currentY + lineHeight * 3 > pageHeight - margin - 10) {
         addFooterWithPagination();
         doc.addPage();
         pageNumber++;
         currentY = margin;
      }
      doc.setLineWidth(0.2);
      doc.line(margin, currentY, pageWidth - margin, currentY);
      currentY += lineHeight;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(`Total de Vendas no Período: ${filteredCustomerSales.length}`, margin, currentY);
      currentY += lineHeight;

      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(`Valor Total Vendido no Período: ${formatCurrency(grandTotalAmount)}`, margin, currentY);
      currentY += (lineHeight * 1.2);
      
      currentY += 25;
      if (currentY > pageHeight - 40) {
        addFooterWithPagination();
        doc.addPage();
        pageNumber++;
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

      addFooterWithPagination();
      // @ts-ignore
      if (typeof doc.putTotalPages === 'function') {
        // @ts-ignore
        doc.putTotalPages('{totalPages}');
      } else { 
         for (let i = 1; i <= pageNumber; i++) {
            doc.setPage(i);
            const pageStr = `Página ${i} de ${pageNumber}`;
             doc.setFontSize(8);
            doc.text(pageStr, pageWidth - margin - doc.getStringUnitWidth(pageStr) * doc.getFontSize() / doc.internal.scaleFactor, pageHeight - margin + 5);
        }
      }
      

      doc.save(`relatorio_vendas_${customer.name.replace(/\s+/g, '_')}_${format(startDate, "yyyyMMdd")}_${format(endDate, "yyyyMMdd")}.pdf`);
      toast({ title: "Relatório Gerado!", description: "O PDF do relatório de vendas do cliente foi gerado." });

    } catch (error: any) {
      console.error("Erro ao gerar relatório PDF:", error);
      toast({
        title: "Erro ao Gerar PDF",
        description: error.message || "Não foi possível gerar o relatório. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingCustomerReportPdf(false);
    }
  };


  return (
    <>
      <PageHeader
        title="Vendas"
        description="Gerencie suas vendas ou registre uma nova."
      >
        <Button onClick={handleOpenCreateSaleForm} disabled={!db || isDataLoading || isLoading || isGeneratingCustomerReportPdf}>
          {(isDataLoading || isLoading) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          <PlusCircle className="mr-2 h-4 w-4" />
          Registrar Nova Venda
        </Button>
      </PageHeader>

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle>Filtrar Vendas Exibidas</CardTitle>
          <CardDescription>
            Busque por vendas registradas para exibição na lista abaixo.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2 items-center">
            <Input
              placeholder="Buscar por Cód. Venda ou Cliente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-9 flex-grow"
            />
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full sm:w-[240px] justify-start text-left font-normal h-9",
                    !selectedDate && activePeriodFilter === null && "text-muted-foreground"
                  )}
                >
                  <CalendarIconLucide className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "dd/MM/yyyy", { locale: ptBR }) :
                   activePeriodFilter ?
                     (activePeriodFilter === "today" ? "Hoje" :
                      activePeriodFilter === "week" ? "Esta Semana" :
                      activePeriodFilter === "month" ? "Este Mês" :
                      activePeriodFilter === "year" ? "Este Ano" :
                      "Período") :
                   <span>Data da Venda</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={handleDateSelect}
                  initialFocus
                  locale={ptBR}
                  disabled={(date) => date > new Date()}
                />
              </PopoverContent>
            </Popover>
            {(searchTerm || selectedDate || activePeriodFilter) && (
              <Button variant="ghost" onClick={clearFilters} className="h-9">
                <X className="mr-2 h-4 w-4" />
                Limpar Filtros
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {(["today", "week", "month", "year"] as PeriodFilter[]).map((period) => (
              <Button
                key={period}
                variant={activePeriodFilter === period ? "default" : "outline"}
                size="sm"
                onClick={() => handlePeriodFilterClick(period)}
                className="h-9"
              >
                {period === "today" && "Hoje"}
                {period === "week" && "Esta Semana"}
                {period === "month" && "Este Mês"}
                {period === "year" && "Este Ano"}
              </Button>
            ))}
          </div>
          </CardContent>
        </Card>

        <Card className="mb-6 shadow-md">
          <CardHeader>
            <CardTitle>Exportar Relatório de Vendas por Cliente</CardTitle>
            <CardDescription>Selecione um cliente e um período para gerar um PDF com as vendas.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div className="md:col-span-1 flex flex-col space-y-1.5">
                <Label htmlFor="customerReportSelect">Cliente</Label>
                <Select
                  value={selectedCustomerIdForReport}
                  onValueChange={setSelectedCustomerIdForReport}
                  disabled={isDataLoading || customers.length === 0}
                >
                  <SelectTrigger id="customerReportSelect" className="h-9">
                    <SelectValue placeholder={customers.length === 0 ? "Nenhum cliente" : "Selecione um cliente"} />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map(customer => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-1 flex flex-col space-y-1.5">
                <Label htmlFor="dateRangeReportButton">Período</Label>
                 <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        id="dateRangeReportButton"
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal h-9",
                          !selectedDateRangeForReport && "text-muted-foreground"
                        )}
                      >
                        <CalendarIconLucide className="mr-2 h-4 w-4" />
                        {selectedDateRangeForReport?.from ? (
                          selectedDateRangeForReport.to ? (
                            <>
                              {format(selectedDateRangeForReport.from, "dd/MM/yy", {locale: ptBR})} -{" "}
                              {format(selectedDateRangeForReport.to, "dd/MM/yy", {locale: ptBR})}
                            </>
                          ) : (
                            format(selectedDateRangeForReport.from, "dd/MM/yy", {locale: ptBR})
                          )
                        ) : (
                          <span>Selecione o período</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={selectedDateRangeForReport?.from}
                        selected={selectedDateRangeForReport}
                        onSelect={setSelectedDateRangeForReport}
                        numberOfMonths={1} 
                        locale={ptBR}
                        disabled={(date) => false } // Allow any date
                      />
                    </PopoverContent>
                  </Popover>
              </div>
              <Button
                onClick={handleExportCustomerSalesReport}
                disabled={
                  isGeneratingCustomerReportPdf ||
                  !selectedCustomerIdForReport ||
                  !selectedDateRangeForReport?.from ||
                  !selectedDateRangeForReport?.to ||
                  isDataLoading
                }
                className="h-9"
              >
                {isGeneratingCustomerReportPdf && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <FileText className="mr-2 h-4 w-4" />
                Exportar PDF
              </Button>
            </div>
             {(!selectedCustomerIdForReport || !selectedDateRangeForReport?.from || !selectedDateRangeForReport?.to) && (
                <p className="text-xs text-muted-foreground pt-1">
                    Por favor, selecione um cliente e um período (data de início e fim) para exportar o relatório.
                </p>
            )}
          </CardContent>
        </Card>

        <div className="mt-6">
          {isLoading ? (
             <div className="p-6 text-center flex items-center justify-center">
                <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                Carregando vendas...
              </div>
          ) : !db ? (
            <Card>
              <CardContent className="p-6 text-center text-destructive-foreground bg-destructive/80 rounded-md">
                Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
              </CardContent>
            </Card>
          ) : sales.length === 0 && !isLoading? ( 
            <Card>
              <CardContent className="p-6 text-center text-muted-foreground">
                Nenhuma venda registrada ainda.
              </CardContent>
            </Card>
          ) : filteredSales.length === 0 && !isLoading ? ( 
            <Card>
              <CardContent className="p-6 text-center text-muted-foreground">
                Nenhuma venda encontrada com os filtros aplicados para exibição.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSales.map((sale) => (
                <SaleListItemCard
                  key={sale.id}
                  sale={sale}
                  onEdit={() => handleOpenEditSaleForm(sale)}
                  onDelete={() => handleOpenDeleteConfirmation(sale)}
                  disabled={!db || isDataLoading || isGeneratingCustomerReportPdf}
                />
              ))}
            </div>
          )}
        </div>


      <Dialog open={isSaleFormOpen} onOpenChange={(isOpen) => {
        if (!isOpen && !isCancelConfirmationOpen) { // Only close if not triggered by cancel confirmation
          setIsSaleFormOpen(false);
          setEditingSale(null);
        }
      }}>
        <DialogContent className="sm:max-w-2xl bg-card overflow-y-auto max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="font-headline">
              {editingSale ? `Editar Venda ${editingSale.saleCode}` : "Registrar Nova Venda"}
            </DialogTitle>
            <DialogDescription>
              {editingSale
                ? "Atualize os detalhes da venda."
                : "Preencha as informações da nova venda."}
            </DialogDescription>
          </DialogHeader>
          <SaleForm
            customers={customers}
            products={products}
            initialData={editingSale}
            onSubmit={handleSubmitSaleForm}
            onCancel={() => {
              setIsCancelConfirmationOpen(true);
            }}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteConfirmationOpen} onOpenChange={setIsDeleteConfirmationOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão de Venda</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a venda {saleToDelete?.saleCode}? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setSaleToDelete(null);
            }}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeleteSale}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isCancelConfirmationOpen} onOpenChange={setIsCancelConfirmationOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Cancelamento</AlertDialogTitle>
            <AlertDialogDescription>
              Você tem certeza que deseja cancelar? Todas as alterações não salvas serão perdidas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar Editando</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              setIsCancelConfirmationOpen(false);
              setIsSaleFormOpen(false);
              setEditingSale(null);
            }}>
              Sim, Cancelar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
