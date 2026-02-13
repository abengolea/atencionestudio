'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Loader2,
  Scale,
  User,
  Clock,
  CheckCircle,
  XCircle,
  MessageSquarePlus,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import type { IntakeLead, LeadStatus } from '@/types/intake';
import { CASE_TYPE_LABELS, type CaseType } from '@/types/intake';

const STATUS_CONFIG: Record<
  LeadStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: typeof Clock }
> = {
  intake: { label: 'En curso', variant: 'secondary', icon: Clock },
  pending_review: { label: 'Pendiente', variant: 'default', icon: AlertTriangle },
  more_data: { label: 'Más datos', variant: 'outline', icon: MessageSquarePlus },
  accepted: { label: 'Aceptado', variant: 'default', icon: CheckCircle },
  rejected: { label: 'Rechazado', variant: 'destructive', icon: XCircle },
};

export default function PanelCasosPage() {
  const [leads, setLeads] = useState<IntakeLead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const fetchLeads = async (status?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const url = status && status !== 'all'
        ? `/api/panel/cases?status=${status}`
        : '/api/panel/cases';
      const response = await fetch(url);

      if (response.status === 401) {
        router.push('/panel/login');
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setLeads(data.leads);
    } catch (err: any) {
      setError(err.message || 'Error al cargar los casos.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads(activeTab);
  }, [activeTab]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/panel/login');
  };

  const getStatusBadge = (status: LeadStatus) => {
    const config = STATUS_CONFIG[status];
    const Icon = config.icon;
    return (
      <Badge variant={config.variant} className="gap-1">
        <Icon size={12} />
        {config.label}
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Scale className="w-6 h-6 text-primary" />
            <h1 className="font-headline text-xl font-bold">Panel de Intake</h1>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Cerrar sesión
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          {(['intake', 'pending_review', 'more_data', 'accepted', 'rejected'] as LeadStatus[]).map(
            (status) => {
              const config = STATUS_CONFIG[status];
              const count = leads.filter((l) => activeTab === 'all' || activeTab === status).length;
              return (
                <Card key={status} className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => setActiveTab(status)}>
                  <CardContent className="pt-4 pb-3 px-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">{config.label}</p>
                      <config.icon size={14} className="text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              );
            }
          )}
        </div>

        {/* Case list */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="pending_review">Pendientes</TabsTrigger>
            <TabsTrigger value="more_data">Más datos</TabsTrigger>
            <TabsTrigger value="accepted">Aceptados</TabsTrigger>
            <TabsTrigger value="rejected">Rechazados</TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="mt-4">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="h-6 w-6 animate-spin mr-2" />
                <p>Cargando casos...</p>
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-64 text-destructive">
                <AlertTriangle className="mr-2" />
                <p>{error}</p>
              </div>
            ) : leads.length === 0 ? (
              <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No hay casos en esta categoría.</p>
              </div>
            ) : (
              <Card>
                <CardContent className="pt-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Tipo de caso</TableHead>
                        <TableHead>Completitud</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead className="text-right">Acción</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leads.map((lead) => (
                        <TableRow key={lead.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <User size={14} className="text-muted-foreground" />
                              <span className="font-medium">
                                {lead.caseProfile.personalData.fullName || 'Sin nombre'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {lead.caseProfile.caseType
                              ? CASE_TYPE_LABELS[lead.caseProfile.caseType as CaseType] || lead.caseProfile.caseType
                              : 'Sin clasificar'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="w-16 bg-muted rounded-full h-2">
                                <div
                                  className="bg-primary rounded-full h-2 transition-all"
                                  style={{ width: `${lead.completeness}%` }}
                                />
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {lead.completeness}%
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(lead.status)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {new Date(lead.createdAt).toLocaleDateString('es-AR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                            })}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/panel/casos/${lead.id}`}>
                                Ver detalle
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
