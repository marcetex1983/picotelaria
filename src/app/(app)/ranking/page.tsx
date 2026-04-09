
"use client";

import * as React from "react";
import {
  collection,
  getDocs,
  query,
  Timestamp,
  DocumentData,
} from "firebase/firestore";
import { Crown, Loader2, User, Package, Trophy } from "lucide-react";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import type { Sale } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface CustomerRanking {
  customerId: string;
  customerName: string;
  totalValue: number;
}

interface ProductRanking {
  productId: string;
  productName: string;
  totalQuantity: number;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);

const RankingRow = ({
  rank,
  name,
  value,
}: {
  rank: number;
  name: string;
  value: string;
}) => {
  const isTopThree = rank <= 3;
  const getMedal = () => {
    if (rank === 1)
      return <Trophy className="h-5 w-5 text-amber-400" />;
    if (rank === 2)
      return <Trophy className="h-5 w-5 text-gray-400" />;
    if (rank === 3)
      return <Trophy className="h-5 w-5 text-amber-600" />;
    return <span className="w-5 text-center">{rank}</span>;
  };

  return (
    <TableRow
      className={
        isTopThree ? "bg-accent/50" : ""
      }
    >
      <TableCell className="w-12 text-center">{getMedal()}</TableCell>
      <TableCell className="font-medium">{name}</TableCell>
      <TableCell className="text-right font-semibold">{value}</TableCell>
    </TableRow>
  );
};

export default function RankingPage() {
  const [customerRanking, setCustomerRanking] = React.useState<
    CustomerRanking[]
  >([]);
  const [productRanking, setProductRanking] = React.useState<ProductRanking[]>(
    []
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const { toast } = useToast();

  React.useEffect(() => {
    const fetchSalesAndProcessRankings = async () => {
      if (!db) {
        toast({
          title: "Erro de Configuração",
          description: "O Firestore não está disponível.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }
      setIsLoading(true);

      try {
        const salesCollectionRef = collection(db, "sales");
        const salesQuery = query(salesCollectionRef);
        const salesSnapshot = await getDocs(salesQuery);

        if (salesSnapshot.empty) {
          setCustomerRanking([]);
          setProductRanking([]);
          setIsLoading(false);
          return;
        }

        const sales: Sale[] = salesSnapshot.docs.map((docSnapshot) => {
          const docData = docSnapshot.data() as DocumentData;
          return { ...docData, id: docSnapshot.id } as Sale;
        });

        // Process Customer Ranking
        const customerData: { [id: string]: CustomerRanking } = {};
        sales.forEach((sale) => {
          if (!customerData[sale.customerId]) {
            customerData[sale.customerId] = {
              customerId: sale.customerId,
              customerName: sale.customerName || "Cliente Desconhecido",
              totalValue: 0,
            };
          }
          customerData[sale.customerId].totalValue += sale.totalAmount || 0;
        });
        const sortedCustomerRanking = Object.values(customerData).sort(
          (a, b) => b.totalValue - a.totalValue
        );
        setCustomerRanking(sortedCustomerRanking);

        // Process Product Ranking
        const productData: { [id: string]: ProductRanking } = {};
        sales.forEach((sale) => {
          sale.items.forEach((item) => {
            if (!productData[item.productId]) {
              productData[item.productId] = {
                productId: item.productId,
                productName: item.productName || "Produto Desconhecido",
                totalQuantity: 0,
              };
            }
            productData[item.productId].totalQuantity += item.quantity || 0;
          });
        });
        const sortedProductRanking = Object.values(productData).sort(
          (a, b) => b.totalQuantity - a.totalQuantity
        );
        setProductRanking(sortedProductRanking);
      } catch (error) {
        console.error("Erro ao processar rankings de vendas:", error);
        toast({
          title: "Erro ao carregar rankings",
          description:
            "Não foi possível processar os dados de vendas. Tente novamente.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchSalesAndProcessRankings();
  }, [toast]);

  return (
    <>
      <PageHeader
        title="Ranking de Vendas"
        description="Visualize seus clientes e produtos campeões de vendas."
      />

      {isLoading ? (
        <div className="flex justify-center items-center p-10">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="ml-2">Calculando rankings...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="shadow-lg">
            <CardHeader>
              <div className="flex items-center gap-2">
                <User className="h-6 w-6 text-primary" />
                <CardTitle>Top Clientes (por Valor)</CardTitle>
              </div>
              <CardDescription>
                Clientes que mais compraram em valor total.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {customerRanking.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 text-center">Pos.</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="text-right">Valor Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customerRanking.map((customer, index) => (
                      <RankingRow
                        key={customer.customerId}
                        rank={index + 1}
                        name={customer.customerName}
                        value={formatCurrency(customer.totalValue)}
                      />
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center p-4">
                  Nenhuma venda encontrada para gerar o ranking de clientes.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Package className="h-6 w-6 text-primary" />
                <CardTitle>Top Produtos (por Quantidade)</CardTitle>
              </div>
              <CardDescription>
                Produtos mais vendidos em unidades.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {productRanking.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 text-center">Pos.</TableHead>
                      <TableHead>Produto</TableHead>
                      <TableHead className="text-right">
                        Quantidade Vendida
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productRanking.map((product, index) => (
                      <RankingRow
                        key={product.productId}
                        rank={index + 1}
                        name={product.productName}
                        value={`${product.totalQuantity} un.`}
                      />
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center p-4">
                  Nenhuma venda encontrada para gerar o ranking de produtos.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

    