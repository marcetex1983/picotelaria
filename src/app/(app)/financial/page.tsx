
"use client";

import * as React from "react";
import { PageHeader } from "@/components/page-header";
import { FinancialSaleCard } from "./components/financial-sale-card";
import type { Sale } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, query, orderBy, DocumentData, Timestamp } from "firebase/firestore";
import { Loader2, DollarSign, AlertTriangle, CalendarIcon, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  isValid
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from "@/lib/utils";

const formatCurrency = (value?: number) => {
  if (value === undefined || value === null) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

type PeriodFilter = "today" | "week" | "month" | "year";

export default function FinancialPage() {
  const [sales, setSales] = React.useState<Sale[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = React.useState("");
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const [selectedYear, setSelectedYear] = React.useState<number>(Math.max(2025, currentYear));
  const [selectedMonth, setSelectedMonth] = React.useState<number>(currentMonth);

  const availableYears = React.useMemo(() => {
    const years = new Set<number>();
    years.add(2025); 
    sales.forEach(sale => {
      if (sale.saleDate) {
        const d = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
        if (isValid(d)) years.add(d.getFullYear());
      }
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [sales]);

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
        const docData = docSnapshot.data() as DocumentData;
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
      console.error("Erro ao buscar vendas para financeiro:", error);
      toast({
        title: "Erro ao buscar vendas",
        description: "Não foi possível carregar os dados financeiros. Tente novamente.",
        variant: "destructive",
      });
      setSales([]);
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    if (!db) {
      toast({
        title: "Erro de Configuração do Firebase",
        description: "O Firestore não está disponível. Verifique a configuração.",
        variant: "destructive",
      });
      setIsLoading(false);
      setSales([]);
      return;
    }
    fetchSales();
  }, [fetchSales, toast, db]);

  const handleUpdateSaleStatus = async (
    saleId: string,
    updates: Partial<Pick<Sale, 'isPaid' | 'paymentDate'>>
  ) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    
    const currentSale = sales.find(s => s.id === saleId);
    if (!currentSale) {
      toast({ title: "Erro", description: "Venda não encontrada para atualização.", variant: "destructive" });
      return;
    }

    const cleanUpdates = {
      isPaid: updates.isPaid !== undefined ? updates.isPaid : currentSale.isPaid,
      paymentDate: updates.paymentDate !== undefined ? (updates.paymentDate || null) : currentSale.paymentDate,
    };

    try {
      const saleDocRef = doc(db, "sales", saleId);
      await updateDoc(saleDocRef, cleanUpdates);
      
      setSales(prevSales =>
        prevSales.map(s =>
          s.id === saleId ? { ...s, ...cleanUpdates } : s
        )
      );
    } catch (error) {
      console.error("Erro ao atualizar status da venda:", error);
      toast({
        title: "Erro ao atualizar status",
        description: "Não foi possível salvar as alterações. Tente novamente.",
        variant: "destructive",
      });
      fetchSales(); 
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
  };

  const filteredSales = React.useMemo(() => {
    return sales.filter((sale) => {
      const searchTermLower = searchTerm.toLowerCase();
      const matchesSearchTerm = 
        searchTerm === "" ||
        sale.saleCode.toLowerCase().includes(searchTermLower) ||
        (sale.customerName && sale.customerName.toLowerCase().includes(searchTermLower));

      let matchesDate = false;
      if (sale.saleDate) {
        const saleDateObj = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
        if (isValid(saleDateObj)) {
            matchesDate = saleDateObj.getFullYear() === selectedYear && saleDateObj.getMonth() === selectedMonth;
        }
      }
      return matchesSearchTerm && matchesDate;
    });
  }, [sales, searchTerm, selectedYear, selectedMonth]);


  const { totalSalesValue, totalPendingValue } = React.useMemo(() => {
    const currentSales = filteredSales; 
    const totalSales = currentSales.reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
    const totalPending = currentSales
      .filter(sale => !sale.isPaid)
      .reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
    return { totalSalesValue: totalSales, totalPendingValue: totalPending };
  }, [filteredSales]);

  const totalSalesValueYear = React.useMemo(() => {
    return sales.reduce((sum, sale) => {
      if (sale.saleDate) {
        const d = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
        if (isValid(d) && d.getFullYear() === selectedYear) {
          return sum + (sale.totalAmount || 0);
        }
      }
      return sum;
    }, 0);
  }, [sales, selectedYear]);

  return (
    <>
      <PageHeader
        title="Financeiro"
        description="Acompanhe o status de pagamento das suas vendas."
      >
        <div className="text-right sm:text-left md:text-right">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-0.5">
            Total Fechado em {selectedYear}
          </p>
          <p className="text-2xl md:text-3xl font-extrabold" style={{ color: '#ec1337' }}>
            {formatCurrency(totalSalesValueYear)}
          </p>
        </div>
      </PageHeader>

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">Filtros Financeiros</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center">
            
            <Select 
              value={selectedYear.toString()} 
              onValueChange={(val) => setSelectedYear(parseInt(val))}
              disabled={isLoading}
            >
              <SelectTrigger className="w-[120px] h-10 font-bold bg-muted/50">
                 <SelectValue placeholder="Ano" />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map(year => (
                  <SelectItem key={year} value={year.toString()} className="font-medium">{year}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="w-full overflow-x-auto pb-2 lg:pb-0 custom-scrollbar">
               <Tabs value={selectedMonth.toString()} onValueChange={(val) => setSelectedMonth(parseInt(val))} className="w-full">
                 <TabsList className="h-10 flex w-max lg:w-full bg-muted/50 p-1">
                   {[
                     "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", 
                     "Jul", "Ago", "Set", "Out", "Nov", "Dez"
                   ].map((month, idx) => (
                     <TabsTrigger key={idx} value={idx.toString()} className="flex-1 min-w-[55px] font-medium transition-all data-[state=active]:bg-[#ec1337] data-[state=active]:text-white">
                       {month}
                     </TabsTrigger>
                   ))}
                 </TabsList>
               </Tabs>
            </div>
            
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t">
            <Input
              placeholder="Buscar por Cód. Venda ou Cliente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 flex-grow shadow-sm"
              disabled={isLoading} 
            />
            {searchTerm && (
              <Button variant="ghost" onClick={clearFilters} className="h-10 shrink-0 text-muted-foreground hover:text-foreground" disabled={isLoading}>
                <X className="mr-2 h-4 w-4" />
                Limpar Busca
              </Button>
            )}
          </div>
        </CardContent>
      </Card>


      {!isLoading && db && filteredSales.length > 0 && (
        <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="shadow-md">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Valor Total Vendido (Filtrado)</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(totalSalesValue)}</div>
              <p className="text-xs text-muted-foreground">
                Soma das vendas que correspondem aos filtros.
              </p>
            </CardContent>
          </Card>
          <Card className="shadow-md">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Valor Pendente (Filtrado)</CardTitle>
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{formatCurrency(totalPendingValue)}</div>
              <p className="text-xs text-muted-foreground">
                Soma das vendas não pagas que correspondem aos filtros.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {isLoading ? (
        <div className="p-6 text-center flex items-center justify-center">
          <Loader2 className="mr-2 h-6 w-6 animate-spin" />
          Carregando dados financeiros...
        </div>
      ) : !db ? (
        <div className="rounded-lg border bg-destructive text-destructive-foreground shadow-sm p-6 text-center">
            Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
        </div>
      ) : sales.length === 0 ? ( 
         <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 text-center text-muted-foreground">
            Nenhuma venda para exibir no momento.
          </div>
      ): filteredSales.length === 0 ? ( 
         <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 text-center text-muted-foreground">
            Nenhuma venda encontrada com os filtros aplicados.
          </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSales.map((sale) => (
            <FinancialSaleCard
              key={sale.id}
              sale={sale}
              onUpdateStatus={handleUpdateSaleStatus}
            />
          ))}
        </div>
      )}
    </>
  );
}
