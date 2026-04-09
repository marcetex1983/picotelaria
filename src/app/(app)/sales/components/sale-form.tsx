
"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFieldArray } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { saleSchema, type SaleFormData } from "@/lib/schemas";
import type { Customer, Product, Sale } from "@/lib/types";
import { Trash2, PlusCircle, Loader2, FilePenLine, CalendarIcon } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { format, parseISO, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface SaleFormProps {
  customers: Customer[];
  products: Product[];
  initialData?: Sale | null;
  onSubmit: (data: SaleFormData, totalAmount: number) => void;
  onCancel: () => void;
}

const formatCurrency = (value?: number) => {
  if (value === undefined || value === null) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

export function SaleForm({ customers, products, initialData, onSubmit, onCancel }: SaleFormProps) {
  const getInitialDeliveryDate = () => {
    if (initialData?.deliveryDate) {
        const date = typeof initialData.deliveryDate === 'string' 
            ? parseISO(initialData.deliveryDate) 
            : initialData.deliveryDate;
        return isValid(date) ? date : undefined;
    }
    return undefined;
  };

  const form = useForm<SaleFormData>({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      customerId: initialData?.customerId || "",
      items: initialData?.items.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })) || [],
      description: initialData?.description || "",
      deliveryDate: getInitialDeliveryDate(),
    },
  });

  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const [currentItemProductId, setCurrentItemProductId] = React.useState<string>("");
  const [currentItemQuantity, setCurrentItemQuantity] = React.useState<number>(1);

  const watchedItems = form.watch("items");

  const totalAmount = React.useMemo(() => {
    return watchedItems.reduce((sum, item) => {
        const price = item.unitPrice ?? 0;
        return sum + (item.quantity * price);
    }, 0);
  }, [watchedItems]);


  const handleAddItem = () => {
    const product = products.find(p => p.id === currentItemProductId);
    if (product && currentItemQuantity > 0 && product.price !== undefined) {
      const existingItemIndex = fields.findIndex(field => field.productId === product.id);
      if (existingItemIndex !== -1) {
        const existingItem = fields[existingItemIndex];
        update(existingItemIndex, {
          ...existingItem,
          quantity: existingItem.quantity + currentItemQuantity,
          unitPrice: existingItem.unitPrice !== undefined ? existingItem.unitPrice : product.price,
        });
      } else {
        append({
          productId: product.id,
          quantity: currentItemQuantity,
          unitPrice: product.price,
        });
      }
      setCurrentItemProductId("");
      setCurrentItemQuantity(1);
      form.clearErrors("items");
    } else {
      if (!product) form.setError("items", {type: "manual", message: "Selecione um produto válido."});
      if(currentItemQuantity <=0) form.setError("items", {type: "manual", message: "Quantidade deve ser maior que zero."});
      if(product && product.price === undefined) form.setError("items", {type: "manual", message: "Produto selecionado não possui preço."});
    }
  };

  const isSubmitting = form.formState.isSubmitting;

  const handleSubmit = (data: SaleFormData) => {
    onSubmit(data, totalAmount);
  };
  
  const getProductName = (productId: string) => {
    return products.find(p => p.id === productId)?.name || "Produto desconhecido";
  };

  const getMinDeliveryDate = () => {
    if (initialData?.saleDate) {
        const date = typeof initialData.saleDate === 'string' ? parseISO(initialData.saleDate) : initialData.saleDate;
        if (isValid(date)) {
            return new Date(date.setHours(0,0,0,0));
        }
    }
    return new Date(new Date().setHours(0,0,0,0));
  }
  const minDeliveryDate = getMinDeliveryDate();


  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="customerId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Cliente</FormLabel>
                <Select 
                  onValueChange={field.onChange} 
                  defaultValue={field.value} 
                  disabled={isSubmitting || customers.length === 0}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={customers.length === 0 ? "Nenhum cliente disponível" : "Selecione um cliente"} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {customers.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="deliveryDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Data de Entrega</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                        disabled={isSubmitting}
                      >
                        {field.value ? (
                          format(field.value, "dd/MM/yyyy", { locale: ptBR })
                        ) : (
                          <span>Selecione uma data de entrega</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value || undefined}
                      onSelect={field.onChange}
                      disabled={(date) => date < minDeliveryDate}
                      initialFocus
                      locale={ptBR}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-4 rounded-md border p-4">
          <h3 className="text-lg font-medium flex items-center">
            <FilePenLine className="mr-2 h-5 w-5 text-primary" /> Itens da Venda
          </h3>
          <div className="flex items-end gap-2">
            <FormItem className="flex-grow">
              <FormLabel>Produto</FormLabel>
              <Select 
                value={currentItemProductId} 
                onValueChange={setCurrentItemProductId} 
                disabled={isSubmitting || products.length === 0}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={products.length === 0 ? "Nenhum produto disponível" : "Selecione um produto"} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id} disabled={product.price === undefined || product.price === null}>
                      {product.name} ({formatCurrency(product.price)}) 
                      {(product.price === undefined || product.price === null) ? " - Sem preço" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
            <FormItem>
              <FormLabel>Qtde.</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min="1"
                  value={currentItemQuantity}
                  onChange={(e) => setCurrentItemQuantity(parseInt(e.target.value, 10) || 1)}
                  className="w-20"
                  disabled={isSubmitting || !currentItemProductId}
                />
              </FormControl>
            </FormItem>
            <Button type="button" onClick={handleAddItem} disabled={isSubmitting || !currentItemProductId || currentItemQuantity <= 0} size="icon" aria-label="Adicionar Item">
              <PlusCircle className="h-5 w-5"/>
            </Button>
          </div>
           {form.formState.errors.items && !form.formState.errors.items.message && Array.isArray(form.formState.errors.items) && (
            <FormMessage>Verifique os erros nos itens.</FormMessage>
          )}
          {form.formState.errors.items?.message && (
            <FormMessage>{form.formState.errors.items.message}</FormMessage>
          )}

          {fields.length > 0 && (
            <ScrollArea className="h-48 w-full mt-4">
              <div className="space-y-3 pr-2">
              {fields.map((item, index) => {
                const currentItemUnitPrice = form.watch(`items.${index}.unitPrice`) ?? 0;
                const quantity = form.watch(`items.${index}.quantity`) ?? 1;
                const subtotal = currentItemUnitPrice * quantity;

                return (
                    <div key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-background p-3 shadow-sm">
                      <p className="flex-1 font-medium min-w-[150px]">{getProductName(item.productId)}</p>
                      
                      <div className="flex items-center gap-x-4 gap-y-2 flex-wrap">
                        <FormField
                          control={form.control}
                          name={`items.${index}.quantity`}
                          render={({ field }) => (
                            <FormItem className="flex items-center gap-2 space-y-0">
                              <FormLabel className="text-xs text-muted-foreground">Qtde:</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  min="1"
                                  {...field}
                                  onChange={(e) => {
                                      const value = parseInt(e.target.value, 10) || 1;
                                      field.onChange(value > 0 ? value : 1);
                                  }}
                                  className="h-8 w-20"
                                  disabled={isSubmitting}
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`items.${index}.unitPrice`}
                          render={({ field }) => (
                            <FormItem className="flex items-center gap-2 space-y-0">
                               <FormLabel className="text-xs text-muted-foreground">Preço:</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  step="0.01"
                                  {...field}
                                   onChange={(e) => {
                                      const value = e.target.value === '' ? 0 : parseFloat(e.target.value);
                                      field.onChange(value >= 0 ? value : 0);
                                  }}
                                  className="h-8 w-24"
                                  disabled={isSubmitting}
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>
                      
                      <div className="text-right ml-auto pl-4">
                          <p className="text-sm font-semibold">{formatCurrency(subtotal)}</p>
                      </div>

                      <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(index)}
                          disabled={isSubmitting}
                          className="text-destructive hover:text-destructive h-8 w-8"
                          aria-label="Remover item"
                      >
                          <Trash2 className="h-4 w-4" />
                      </Button>
                      <FormMessage className="w-full text-xs">{form.formState.errors?.items?.[index]?.quantity?.message}</FormMessage>
                       <FormMessage className="w-full text-xs">{form.formState.errors?.items?.[index]?.unitPrice?.message}</FormMessage>
                    </div>
                );
              })}
              </div>
            </ScrollArea>
          )}
        </div>
         {form.formState.errors.items && !Array.isArray(form.formState.errors.items) && form.formState.errors.items.root?.message && (
          <FormMessage>{form.formState.errors.items.root.message}</FormMessage>
        )}

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descrição da Venda (Opcional)</FormLabel>
              <FormControl>
                <Textarea placeholder="Detalhes adicionais sobre a venda..." {...field} disabled={isSubmitting} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="text-right mt-6 pt-4 border-t">
          <p className="text-xl font-semibold">Total da Venda: {formatCurrency(totalAmount)}</p>
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting || fields.length === 0}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSubmitting ? (initialData ? "Salvando..." : "Registrando...") : (initialData ? "Salvar Alterações" : "Registrar Venda")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
