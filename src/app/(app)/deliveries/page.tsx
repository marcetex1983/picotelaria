
"use client";

import * as React from "react";
import { PageHeader } from "@/components/page-header";
import { DeliveryCard } from "./components/delivery-card";
import type { Sale } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, query, where, orderBy, DocumentData, Timestamp } from "firebase/firestore";
import { Input } from "@/components/ui/input";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { CalendarIcon as CalendarIconLucide, X, Loader2, Truck } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type PeriodFilter = "today" | "week" | "month" | "year";
type DeliveryStatusFilterType = "pending" | "delivered" | "all";

export default function DeliveriesPage() {
  const [allSalesForDeliveries, setAllSalesForDeliveries] = React.useState<Sale[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = React.useState("");
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(undefined);
  const [activePeriodFilter, setActivePeriodFilter] = React.useState<PeriodFilter | null>(null);
  const [deliveryStatusFilter, setDeliveryStatusFilter] = React.useState<DeliveryStatusFilterType>("pending");

  const fetchAllSalesForDeliveries = React.useCallback(async () => {
    if (!db) {
      setIsLoading(false);
      setAllSalesForDeliveries([]);
      return;
    }
    setIsLoading(true);
    try {
      const salesCollectionRef = collection(db, "sales");
      // Order by deliveryDate ASC to see upcoming deliveries first.
      const q = query(
        salesCollectionRef,
        orderBy("deliveryDate", "asc") 
      );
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
      setAllSalesForDeliveries(fetchedSales);
    } catch (error: any) {
      console.error("Erro ao buscar vendas para entregas:", error);
      if (error.message && typeof error.message === 'string' && error.message.toLowerCase().includes("query requires an index")) {
        toast({
          title: "Índice do Banco de Dados Necessário",
          description: "A consulta de entregas requer um índice no Firestore. Por favor, verifique o console do navegador (F12) para o link de criação do índice e crie-o no Firebase console.",
          variant: "destructive",
          duration: 15000
        });
      } else {
        toast({
          title: "Erro ao buscar entregas",
          description: "Não foi possível carregar a lista de vendas. Tente novamente.",
          variant: "destructive",
        });
      }
      setAllSalesForDeliveries([]);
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
      setAllSalesForDeliveries([]);
      return;
    }
    fetchAllSalesForDeliveries();
  }, [fetchAllSalesForDeliveries, toast, db]);

  const handleUpdateDeliveryStatus = async (saleId: string, newDeliveredStatus: boolean, newActualDeliveryDate: Date | null) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return false;
    }
    const sale = allSalesForDeliveries.find(s => s.id === saleId);
    if (!sale) {
      toast({ title: "Erro", description: "Venda não encontrada para atualizar entrega.", variant: "destructive" });
      return false;
    }

    try {
      const saleDocRef = doc(db, "sales", saleId);
      await updateDoc(saleDocRef, {
        isDelivered: newDeliveredStatus,
        actualDeliveryDate: newActualDeliveryDate,
      });
      toast({
        title: newDeliveredStatus ? "Entrega Confirmada!" : "Entrega Revertida!",
        description: newDeliveredStatus ? "A venda foi marcada como entregue." : "O status da entrega foi revertido para pendente.",
      });
      setAllSalesForDeliveries(prevSales =>
        prevSales.map(s =>
          s.id === saleId
            ? { ...s, isDelivered: newDeliveredStatus, actualDeliveryDate: newActualDeliveryDate }
            : s
        )
      );
      return true;
    } catch (error) {
      console.error("Erro ao atualizar status da entrega:", error);
      toast({
        title: "Erro ao atualizar entrega",
        description: "Não foi possível salvar o status da entrega. Tente novamente.",
        variant: "destructive",
      });
      return false;
    }
  };

  const handlePeriodFilterClick = (period: PeriodFilter) => {
    setActivePeriodFilter(period);
    setSelectedDate(undefined);
  };

  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDate(date);
    setActivePeriodFilter(null);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedDate(undefined);
    setActivePeriodFilter(null);
    setDeliveryStatusFilter("pending"); 
  };

  const filteredDeliveries = React.useMemo(() => {
    let sortedDeliveries = [...allSalesForDeliveries];
    // Sort pending deliveries by soonest first, and delivered by most recent first
    sortedDeliveries.sort((a, b) => {
      if (a.isDelivered && !b.isDelivered) return 1;
      if (!a.isDelivered && b.isDelivered) return -1;

      // Both pending: sort by deliveryDate ascending
      if (!a.isDelivered && !b.isDelivered) {
        const dateA = a.deliveryDate ? (typeof a.deliveryDate === 'string' ? parseISO(a.deliveryDate) : a.deliveryDate).getTime() : 0;
        const dateB = b.deliveryDate ? (typeof b.deliveryDate === 'string' ? parseISO(b.deliveryDate) : b.deliveryDate).getTime() : 0;
        return dateA - dateB;
      }
      
      // Both delivered: sort by actualDeliveryDate descending
      if (a.isDelivered && b.isDelivered) {
         const dateA = a.actualDeliveryDate ? (typeof a.actualDeliveryDate === 'string' ? parseISO(a.actualDeliveryDate) : a.actualDeliveryDate).getTime() : 0;
         const dateB = b.actualDeliveryDate ? (typeof b.actualDeliveryDate === 'string' ? parseISO(b.actualDeliveryDate) : b.actualDeliveryDate).getTime() : 0;
         return dateB - dateA;
      }
      
      return 0;
    });

    return sortedDeliveries.filter((sale) => {
      if (deliveryStatusFilter === "pending" && sale.isDelivered) {
        return false;
      }
      if (deliveryStatusFilter === "delivered" && !sale.isDelivered) {
        return false;
      }
      
      const searchTermLower = searchTerm.toLowerCase();
      const matchesSearchTerm =
        searchTerm === "" ||
        sale.saleCode.toLowerCase().includes(searchTermLower) ||
        (sale.customerName && sale.customerName.toLowerCase().includes(searchTermLower));

      let matchesDate = true;
      if (!sale.deliveryDate) {
        matchesDate = false; 
      } else {
        const deliveryDateObj = typeof sale.deliveryDate === 'string' ? parseISO(sale.deliveryDate) : sale.deliveryDate;
        if (!isValid(deliveryDateObj)) {
            matchesDate = false;
        } else if (activePeriodFilter) {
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
          matchesDate = isWithinInterval(deliveryDateObj, { start: startDate, end: endDate });
        } else if (selectedDate) {
          matchesDate = isWithinInterval(deliveryDateObj, { start: startOfDay(selectedDate), end: endOfDay(selectedDate) });
        }
      }
      return matchesSearchTerm && matchesDate; 
    });
  }, [allSalesForDeliveries, searchTerm, selectedDate, activePeriodFilter, deliveryStatusFilter]);

  return (
    <>
      <PageHeader
        title="Gerenciar Entregas"
        description="Acompanhe e atualize o status das suas entregas."
      />

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">Filtrar Entregas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2 items-center">
            <Input
              placeholder="Buscar por Cód. Venda ou Cliente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-9 flex-grow"
              disabled={isLoading} 
            />
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full sm:w-[240px] justify-start text-left font-normal h-9",
                    !selectedDate && activePeriodFilter === null && "text-muted-foreground"
                  )}
                  disabled={isLoading}
                >
                  <CalendarIconLucide className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "dd/MM/yyyy", { locale: ptBR }) :
                   activePeriodFilter ?
                     (activePeriodFilter === "today" ? "Hoje" :
                      activePeriodFilter === "week" ? "Esta Semana" :
                      activePeriodFilter === "month" ? "Este Mês" :
                      activePeriodFilter === "year" ? "Este Ano" :
                      "Período") :
                   <span>Data Prev. Entrega</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={handleDateSelect}
                  initialFocus
                  locale={ptBR}
                />
              </PopoverContent>
            </Popover>
            {(searchTerm || selectedDate || activePeriodFilter || deliveryStatusFilter !== "pending") && (
              <Button variant="ghost" onClick={clearFilters} className="h-9" disabled={isLoading}>
                <X className="mr-2 h-4 w-4" />
                Limpar Filtros
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {(["today", "week", "month", "year"] as PeriodFilter[]).map((period) => (
              <Button
                key={period}
                variant={activePeriodFilter === period ? "default" : "outline"}
                size="sm"
                onClick={() => handlePeriodFilterClick(period)}
                className="h-9"
                disabled={isLoading}
              >
                {period === "today" && "Hoje"}
                {period === "week" && "Esta Semana"}
                {period === "month" && "Este Mês"}
                {period === "year" && "Este Ano"}
              </Button>
            ))}
             <Button
              variant={deliveryStatusFilter === "pending" ? "default" : "outline"}
              size="sm"
              onClick={() => setDeliveryStatusFilter("pending")}
              className="h-9"
              disabled={isLoading}
            >
              Pendentes
            </Button>
             <Button
              variant={deliveryStatusFilter === "delivered" ? "default" : "outline"}
              size="sm"
              onClick={() => setDeliveryStatusFilter("delivered")}
              className="h-9"
              disabled={isLoading}
            >
              Efetuadas
            </Button>
            <Button
              variant={deliveryStatusFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setDeliveryStatusFilter("all")}
              className="h-9"
              disabled={isLoading}
            >
              Todas
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="p-6 text-center flex items-center justify-center">
          <Loader2 className="mr-2 h-6 w-6 animate-spin" />
          Carregando entregas...
        </div>
      ) : !db ? (
        <Card>
          <CardContent className="p-6 text-center text-destructive-foreground bg-destructive/80 rounded-md">
            Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
          </CardContent>
        </Card>
      ) : allSalesForDeliveries.length === 0 && !isLoading ? (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground flex flex-col items-center gap-3">
            <Truck className="h-12 w-12 text-muted-foreground/70" />
            Nenhuma venda encontrada para gerenciar entregas.
          </CardContent>
        </Card>
      ) : filteredDeliveries.length === 0 && !isLoading ? (
         <Card>
            <CardContent className="p-6 text-center text-muted-foreground">
                Nenhuma entrega encontrada com os filtros aplicados.
            </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDeliveries.map((sale) => (
            <DeliveryCard
              key={sale.id}
              sale={sale}
              onUpdateDeliveryStatus={handleUpdateDeliveryStatus}
            />
          ))}
        </div>
      )}
    </>
  );
}
