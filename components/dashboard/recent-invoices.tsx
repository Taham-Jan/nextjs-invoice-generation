'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Invoice } from '@/types/invoice';
import { formatDate } from '@/lib/utils';
import { Download, Eye } from 'lucide-react';
import Link from 'next/link';
import { useDownloadInvoice } from '@/lib/hooks/use-invoices';
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';
import { staggerContainer, staggerItem } from '@/lib/utils/animations';

interface RecentInvoicesProps {
  invoices: Invoice[];
  isLoading?: boolean;
}

export function RecentInvoices({ invoices, isLoading }: RecentInvoicesProps) {
  const downloadInvoice = useDownloadInvoice();
  const { toast } = useToast();

  const handleDownload = async (id: string, invoiceNumber: number) => {
    try {
      await downloadInvoice.mutateAsync(id);
      toast({
        title: 'Success',
        description: `Invoice #${invoiceNumber} downloaded successfully`,
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to download invoice',
        variant: 'destructive',
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Invoices</CardTitle>
          <CardDescription>Your latest invoice activity</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-32 bg-muted animate-pulse rounded" />
                  <div className="h-3 w-24 bg-muted animate-pulse rounded" />
                </div>
                <div className="h-8 w-20 bg-muted animate-pulse rounded" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!invoices || invoices.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Invoices</CardTitle>
          <CardDescription>Your latest invoice activity</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">
              No invoices yet. Create your first invoice to get started.
            </p>
            <Button asChild className="mt-4">
              <Link href="/invoices/new">Create Invoice</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Invoices</CardTitle>
        <CardDescription>Your latest invoice activity</CardDescription>
      </CardHeader>
      <CardContent>
        <motion.div 
          className="space-y-4"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
        >
          {invoices.map((invoice) => (
            <motion.div
              key={invoice._id}
              className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0 transition-colors hover:bg-muted/50 rounded-lg p-2 -m-2"
              variants={staggerItem}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">
                    Invoice #{invoice.invoiceNumber}
                  </p>
                  <Badge variant="outline" className="text-xs">
                    {typeof invoice.company === 'string'
                      ? 'Company'
                      : invoice.companySnapshot?.name || 'Unknown'}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>{formatDate(invoice.invoiceDate)}</span>
                  <span className="font-medium">
                    ${invoice.grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                >
                  <Link href={`/invoices/${invoice._id}`}>
                    <Eye className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDownload(invoice._id, invoice.invoiceNumber)}
                  disabled={downloadInvoice.isPending}
                >
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          ))}
        </motion.div>
        {invoices.length > 0 && (
          <div className="mt-4 pt-4 border-t">
            <Button variant="outline" className="w-full" asChild>
              <Link href="/invoices">View All Invoices</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
