
"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { PackageIcon, Hash, CalendarDays, User, Info, CheckCircle2, Truck, Loader2, CalendarIcon as CalendarIconLucide, MapPin, Undo2 } from "lucide-react";
import { format, parseISO, isValid, isBefore, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Sale } from "@/lib/types";
import { cn } from "@/lib/utils";

interface DeliveryCardProps {
  sale: Sale;
  onUpdateDeliveryStatus: (saleId: string, isDelivered: boolean, actualDeliveryDate: Date | null) => Promise<boolean>;
}

const formatCurrency = (value?: number) => {
  if (value === undefined || value === null) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

const formatDate = (date: string | Date, formatStr: string) => {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    if (!isValid(dateObj)) return "Data inválida";
    return format(dateObj, formatStr, { locale: ptBR });
};

const getValidDate = (date?: string | Date | null): Date | null => {
    if (!date) return null;
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    return isValid(dateObj) ? dateObj : null;
};

export function DeliveryCard({ sale, onUpdateDeliveryStatus }: DeliveryCardProps) {
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [selectedActualDate, setSelectedActualDate] = React.useState<Date | undefined>(new Date());

  const deliveryDateFormatted = sale.deliveryDate ? formatDate(sale.deliveryDate, "dd/MM/yyyy") : "Data inválida";
  const saleDateFormatted = sale.saleDate ? formatDate(sale.saleDate, "dd/MM/yy HH:mm") : "Data inválida";
  const actualDeliveryDateFormatted = sale.actualDeliveryDate ? formatDate(sale.actualDeliveryDate, "dd/MM/yy HH:mm") : null;
  
  const saleDateObj = getValidDate(sale.saleDate);
  const minDateForActualDelivery = saleDateObj ? startOfDay(saleDateObj) : startOfDay(new Date());


  const handleConfirmDelivery = async () => {
    if (!selectedActualDate && !sale.isDelivered) {
        return;
    }
    setIsProcessing(true);
    // Use the current time when confirming, not just the date part.
    const now = new Date();
    const finalDeliveryDateTime = new Date(
      selectedActualDate!.getFullYear(),
      selectedActualDate!.getMonth(),
      selectedActualDate!.getDate(),
      now.getHours(),
      now.getMinutes(),
      now.getSeconds()
    );

    const success = await onUpdateDeliveryStatus(sale.id, true, finalDeliveryDateTime);
    if (!success) {
        setIsProcessing(false);
    }
  };

  const handleRevertDelivery = async () => {
    setIsProcessing(true);
    const success = await onUpdateDeliveryStatus(sale.id, false, null);
    if (!success) {
        setIsProcessing(false);
    }
  }

  React.useEffect(() => {
    const actualDeliveryDateObj = getValidDate(sale.actualDeliveryDate);
    if (sale.isDelivered && actualDeliveryDateObj) {
      setSelectedActualDate(actualDeliveryDateObj);
    } else {
      setSelectedActualDate(new Date());
    }
  }, [sale.isDelivered, sale.actualDeliveryDate]);

  const cardClassName = cn(
    "shadow-md w-full flex flex-col transition-all duration-300", // Reduced shadow from shadow-lg
    isProcessing && "opacity-70 pointer-events-none",
    sale.isDelivered && "bg-green-50/70 border-green-200 shadow-green-100/50" // Lighter green and shadow
  );

  return (
    <Card className={cardClassName}>
      <CardHeader className="p-3">
        <div className="flex justify-between items-start">
            <div>
                <CardTitle className="font-headline text-base flex items-center text-primary">
                  {!sale.isDelivered && <Truck className="h-4 w-4 mr-1.5 animate-pulse" />}
                  <Hash className="h-4 w-4 mr-0.5" /> Venda {sale.saleCode}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Venda: {saleDateFormatted}
                </CardDescription>
            </div>
             <div className="text-right">
                <p className="text-md font-semibold text-foreground">{formatCurrency(sale.totalAmount)}</p>
            </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 space-y-2 flex-grow">
        <div className="space-y-0.5">
            <h4 className="text-xs font-medium flex items-start text-muted-foreground">
                <User className="h-3 w-3 mr-1.5 mt-0.5 shrink-0" />
                Cliente: <span className="ml-1 font-semibold text-card-foreground truncate max-w-[150px] sm:max-w-[200px]">{sale.customerName || "N/A"}</span>
            </h4>
            <h4 className="text-xs font-medium flex items-start text-muted-foreground">
                <MapPin className="h-3 w-3 mr-1.5 mt-0.5 shrink-0" />
                Endereço: <span className="ml-1 font-semibold text-card-foreground truncate max-w-[150px] sm:max-w-[200px]">{sale.customerAddress || "Não disponível"}</span>
            </h4>
            <h4 className="text-xs font-medium flex items-center text-muted-foreground">
                <CalendarDays className="h-3 w-3 mr-1.5 shrink-0" />
                Prev. Entrega: <span className="ml-1 font-semibold text-card-foreground">{deliveryDateFormatted}</span>
            </h4>
            {sale.isDelivered && actualDeliveryDateFormatted && (
              <h4 className="text-xs font-medium flex items-center text-green-600">
                <CheckCircle2 className="h-3 w-3 mr-1.5" />
                Entregue em: <span className="ml-1 font-semibold">{actualDeliveryDateFormatted}</span>
              </h4>
            )}
             {sale.isPaid ? (
                <p className="text-[11px] text-green-600 flex items-center"><CheckCircle2 className="h-2.5 w-2.5 mr-1"/> Pagamento Confirmado</p>
            ) : (
                <p className="text-[11px] text-amber-600 flex items-center"><Info className="h-2.5 w-2.5 mr-1"/> Pagamento Pendente</p>
            )}
        </div>
         <div>
            <h4 className="text-xs font-medium mb-0.5 flex items-center text-muted-foreground">
                <PackageIcon className="h-3 w-3 mr-1.5" />
                Itens:
            </h4>
            {sale.items && sale.items.length > 0 ? (
              <ul className="list-disc list-inside pl-3 text-xs space-y-0 max-h-20 overflow-y-auto text-card-foreground">
                  {sale.items.map((item, index) => (
                      <li key={`${item.productId}-${index}`} className="truncate">
                          {item.quantity}x {item.productName || "Produto"}
                      </li>
                  ))}
              </ul>
            ) : (
              <p className="text-xs pl-3 text-muted-foreground">Nenhum item.</p>
            )}
         </div>
        {sale.description && (
             <p className="text-[11px] mt-1.5 pt-1.5 border-t border-dashed text-muted-foreground border-border">
                <span className="font-semibold">Obs:</span> <span className="truncate block">{sale.description}</span>
             </p>
        )}
      </CardContent>
      {!sale.isDelivered && (
        <CardFooter className="p-2 pt-2 border-t border-border flex flex-col gap-2 items-stretch">
            <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    size="sm"
                    className={cn(
                      "w-full justify-start text-left font-normal h-8 text-xs",
                      !selectedActualDate && "text-muted-foreground"
                    )}
                    disabled={isProcessing}
                  >
                    <CalendarIconLucide className="mr-1.5 h-3.5 w-3.5" />
                    {selectedActualDate ? format(selectedActualDate, "dd/MM/yy", { locale: ptBR }) : "Data Entrega"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={selectedActualDate}
                    onSelect={setSelectedActualDate}
                    disabled={(date) => date > new Date() || isBefore(date, minDateForActualDelivery)}
                    initialFocus
                    locale={ptBR}
                  />
                </PopoverContent>
            </Popover>
            <Button
                size="sm"
                onClick={handleConfirmDelivery}
                disabled={isProcessing || !selectedActualDate}
                className="w-full bg-green-600 hover:bg-green-700 text-white h-8 text-xs"
            >
                {isProcessing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin"/> : <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />} Confirmar
            </Button>
        </CardFooter>
      )}
       {sale.isDelivered && (
        <CardFooter className="p-2 border-t border-green-200 justify-between items-center bg-green-50/70">
          <p className="text-xs text-green-700 flex items-center font-semibold">
            <CheckCircle2 className="h-4 w-4 mr-1.5" /> Entregue!
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRevertDelivery}
            disabled={isProcessing}
            className="border-green-600 text-green-700 hover:bg-green-100 hover:text-green-800 h-8 text-xs px-2"
          >
            {isProcessing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Undo2 className="mr-1.5 h-3.5 w-3.5" />}
            Reverter
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
