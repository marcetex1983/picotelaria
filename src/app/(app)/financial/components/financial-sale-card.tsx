
"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { CalendarIcon, PackageIcon, Hash, Truck } from "lucide-react"; // Truck adicionado
import { format, parseISO, isValid } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Sale } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FinancialSaleCardProps {
  sale: Sale;
  onUpdateStatus: (saleId: string, updates: Partial<Pick<Sale, 'isPaid' | 'paymentDate'>>) => void;
}

const formatCurrency = (value?: number) => {
  if (value === undefined || value === null) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

export function FinancialSaleCard({ sale, onUpdateStatus }: FinancialSaleCardProps) {
  const [isPaid, setIsPaid] = React.useState(sale.isPaid);

  const getInitialPaymentDate = () => {
      if (sale.paymentDate) {
        const date = typeof sale.paymentDate === 'string' ? parseISO(sale.paymentDate) : sale.paymentDate;
        return isValid(date) ? date : undefined;
      }
      return undefined;
  };
  const [paymentDate, setPaymentDate] = React.useState<Date | undefined>(getInitialPaymentDate());

  React.useEffect(() => {
    setIsPaid(sale.isPaid);
    setPaymentDate(getInitialPaymentDate());
  }, [sale]);

  const handlePaidChange = (checked: boolean | 'indeterminate') => {
    const newIsPaid = !!checked;
    setIsPaid(newIsPaid);
    const newPaymentDate = newIsPaid && !paymentDate ? new Date() : (newIsPaid ? paymentDate : null);

    if (newIsPaid && !paymentDate) setPaymentDate(newPaymentDate as Date);
    else if (!newIsPaid) setPaymentDate(undefined);

    onUpdateStatus(sale.id, {
      isPaid: newIsPaid,
      paymentDate: newPaymentDate ? newPaymentDate : null,
    });
  };

  const handlePaymentDateChange = (date: Date | undefined) => {
    setPaymentDate(date);
    const newIsPaid = !!date; 
    if (newIsPaid && !isPaid) { 
      setIsPaid(true);
    } else if (!newIsPaid && isPaid) { 
        setIsPaid(false);
    }

    onUpdateStatus(sale.id, {
      paymentDate: date,
      isPaid: newIsPaid,
    });
  };

  const getSaleDate = () => {
    if (!sale.saleDate) return new Date(0);
    const date = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
    return isValid(date) ? date : new Date(0);
  }

  const formatSaleDate = () => {
      if (!sale.saleDate) return "Data inválida";
      const date = typeof sale.saleDate === 'string' ? parseISO(sale.saleDate) : sale.saleDate;
      return isValid(date) ? format(date, "dd/MM/yyyy HH:mm", { locale: ptBR }) : "Data inválida";
  }

  const formatDeliveryDate = () => {
      if (!sale.deliveryDate) return "Não definida";
      const date = typeof sale.deliveryDate === 'string' ? parseISO(sale.deliveryDate) : sale.deliveryDate;
      return isValid(date) ? format(date, "dd/MM/yyyy", { locale: ptBR }) : "Não definida";
  }

  const saleDateFormatted = formatSaleDate();
  const deliveryDateFormatted = formatDeliveryDate();

  return (
    <Card className={cn("shadow-lg w-full flex flex-col", !isPaid && "card-unpaid")}>
      <CardHeader>
        <div className="flex justify-between items-start">
            <div>
                <CardTitle className={cn("font-headline text-xl flex items-center", !isPaid ? "unpaid-text-normal" : "text-card-foreground")}>
                  {!sale.isDelivered && <Truck className={cn("h-5 w-5 mr-1.5 animate-pulse", !isPaid ? "unpaid-icon-primary" : "text-primary")} />}
                  <Hash className={cn("h-5 w-5 mr-1", !isPaid ? "unpaid-icon-primary" : "text-primary")} /> Venda {sale.saleCode}
                </CardTitle>
                <CardDescription className={cn("text-muted-foreground", !isPaid && "unpaid-text-muted")}>
                    Cliente: {sale.customerName || "N/A"} | Data Venda: {saleDateFormatted} <br />
                    Prev. Entrega: {deliveryDateFormatted} {sale.isDelivered ? "(Entregue)" : "(Pendente)"}
                </CardDescription>
            </div>
            <div className="text-right">
                <p className={cn("text-2xl font-semibold", isPaid ? "text-primary" : "unpaid-text-normal" )}>{formatCurrency(sale.totalAmount)}</p>
            </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 flex-grow">
        <div>
            <h4 className={cn("text-sm font-medium mb-1 flex items-center", !isPaid ? "unpaid-text-muted" : "text-muted-foreground")}>
                <PackageIcon className={cn("h-4 w-4 mr-2",!isPaid && "unpaid-text-muted")} />
                Produtos:
            </h4>
            {sale.items && sale.items.length > 0 ? (
              <ul className={cn("list-disc list-inside pl-2 text-sm space-y-1 max-h-24 overflow-y-auto", !isPaid && "unpaid-text-normal")}>
                  {sale.items.map((item, index) => (
                      <li key={`${item.productId}-${index}`}>
                          {item.quantity}x {item.productName || "Produto desconhecido"} - {formatCurrency(item.totalPrice)}
                      </li>
                  ))}
              </ul>
            ) : (
              <p className={cn("text-sm pl-2", !isPaid ? "unpaid-text-muted" : "text-muted-foreground")}>Nenhum item na venda.</p>
            )}
            {sale.description && (
                 <p className={cn("text-xs mt-2 pt-2 border-t border-dashed", !isPaid ? "unpaid-text-muted unpaid-border" : "text-muted-foreground border-border")}>
                    <span className="font-semibold">Obs:</span> {sale.description}
                 </p>
            )}
        </div>
      </CardContent>
      <CardFooter className={cn("grid grid-cols-1 gap-4 pt-4 border-t", !isPaid && "unpaid-border")}>
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Checkbox
              id={`paid-${sale.id}`}
              checked={isPaid}
              onCheckedChange={handlePaidChange}
              className={cn(!isPaid && "unpaid-checkbox")}
            />
            <Label htmlFor={`paid-${sale.id}`} className={cn("text-sm font-medium", !isPaid ? "unpaid-text-muted" : "text-muted-foreground")}>
              Pago
            </Label>
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={"outline"}
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !paymentDate && !isPaid && "unpaid-text-muted",
                  !paymentDate && isPaid && "text-muted-foreground",
                  !isPaid ? "unpaid-button-date" : "border-input"
                )}
              >
                <CalendarIcon className={cn("mr-2 h-4 w-4", (!isPaid || !paymentDate) && "unpaid-text-muted")} />
                {paymentDate ? format(paymentDate, "dd/MM/yyyy", { locale: ptBR }) : <span>Data Pagamento</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className={cn("w-auto p-0", !isPaid && "unpaid-popover-content")}>
              <Calendar
                mode="single"
                selected={paymentDate}
                onSelect={handlePaymentDateChange}
                initialFocus
                locale={ptBR}
                disabled={(date) => date < getSaleDate() || date > new Date() }
                className={cn(!isPaid && "")}
              />
            </PopoverContent>
          </Popover>
        </div>
      </CardFooter>
    </Card>
  );
}
