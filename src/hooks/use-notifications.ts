
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useToast } from './use-toast';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { startOfDay, endOfDay, isSameDay } from 'date-fns';
import type { Sale } from '@/lib/types';

export function useNotifications() {
  const { toast } = useToast();
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    // Ensure this runs only on the client
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast({
        title: "Navegador não suportado",
        description: "Este navegador não suporta notificações de desktop.",
        variant: "destructive"
      });
      return 'denied';
    }

    const currentPermission = await Notification.requestPermission();
    setPermission(currentPermission);
    
    if (currentPermission === 'granted') {
       toast({
        title: "Notificações Ativadas!",
        description: "Você receberá lembretes sobre suas entregas.",
      });
    } else if (currentPermission === 'denied') {
         toast({
            title: "Notificações Bloqueadas",
            description: "Para receber lembretes, por favor, habilite as notificações nas configurações do seu navegador.",
            variant: "destructive",
        });
    }
    return currentPermission;
  }, [toast]);

  const showNotification = useCallback((title: string, options?: NotificationOptions) => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, options);
    } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted') {
      toast({
        title: 'Permissão Necessária',
        description: 'Por favor, ative as notificações para receber alertas.',
        variant: 'destructive',
      });
    }
  }, [toast]);

  const checkAndNotifyTodaysDeliveries = useCallback(async () => {
    if (!db || typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }

    const now = new Date();
    const lastCheckStr = localStorage.getItem('picotelaria_last_delivery_check');
    const lastCheckDate = lastCheckStr ? new Date(lastCheckStr) : null;

    // Only check after 8 AM and only once per day
    if (now.getHours() < 8 || (lastCheckDate && isSameDay(now, lastCheckDate))) {
      return;
    }

    try {
      const salesCollectionRef = collection(db, 'sales');
      const todayStart = startOfDay(now);
      const todayEnd = endOfDay(now);

      // FIX: Query Firestore with Date objects, not ISO strings.
      // Firestore SDK handles the conversion to its Timestamp format.
      const q = query(
        salesCollectionRef,
        where('isDelivered', '==', false),
        where('deliveryDate', '>=', todayStart),
        where('deliveryDate', '<=', todayEnd)
      );

      const querySnapshot = await getDocs(q);
      const todaysDeliveries = querySnapshot.docs.map(doc => doc.data() as Sale);

      if (todaysDeliveries.length > 0) {
        const messageBody = todaysDeliveries.length === 1
          ? `Você tem 1 entrega para hoje. Cliente: ${todaysDeliveries[0].customerName}.`
          : `Você tem ${todaysDeliveries.length} entregas hoje. Verifique a página de entregas.`;

        showNotification('Lembrete de Entregas Picotelaria', {
          body: messageBody,
          icon: '/logo_picotelaria.png',
          tag: 'daily-delivery-reminder', // To prevent multiple notifications if the logic runs again
        });
      }
      
      localStorage.setItem('picotelaria_last_delivery_check', now.toISOString());

    } catch (error: any) {
      console.error("Erro ao verificar entregas para notificação:", error);
      if (error.message && error.message.toLowerCase().includes("query requires an index")) {
        console.error("Firestore composite index required. Please create it using the link provided in the Firestore console error message.");
      }
    }
  }, [showNotification]);

  return { permission, requestPermission, showNotification, checkAndNotifyTodaysDeliveries };
}
