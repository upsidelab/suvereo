import { useNavigate, useParams } from "react-router-dom";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { DataSet } from "@/lib/types.ts";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { DataSetForm } from "./data-set-form.tsx";
import { DataSetFormSchema } from "./data-set-form-schema.ts";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/util/spinner.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { ConfirmDialog } from "@/components/util/confirm-dialog.tsx";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";

const api = new ApiClient(authenticationProviderInstance);

export function EditDataSetForm() {
  const { hasPermission } = useApplicationContext()!;
  const canChangeDataSets = hasPermission(PERMISSIONS.DATA_SET.CHANGE);
  const canDeleteDataSets = hasPermission(PERMISSIONS.DATA_SET.DELETE);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [dataSet, setDataSet] = useState<DataSet | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Fetch the actual data set
  useEffect(() => {
    const fetchDataSet = async () => {
      if (!id) {
        setError("No data set ID provided");
        setIsLoading(false);
        return;
      }

      try {
        const fetchedDataSet = await api.dataSets().getDataSet(parseInt(id));
        setDataSet(fetchedDataSet);
      } catch (err) {
        console.error("Error fetching data set:", err);
        setError("Failed to load data set");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDataSet();
  }, [id]);

  const deleteDataSet = async () => {
    if (!dataSet?.id) return;
    await api.dataSets().deleteDataSet(dataSet.id);
    toast.success(`${dataSet.name} deleted`);
    navigate('/data-sets');
  };

  const handleSubmit = async (values: DataSetFormSchema) => {
    if (!id || !dataSet) {
      console.error("No data set ID or data available");
      return;
    }

    const updatedDataSet: DataSet = {
      ...dataSet,
      ...values
    };

    await api.dataSets().updateDataSet(parseInt(id), updatedDataSet);
    toast.success(`${updatedDataSet.name} saved`);

    // The root loader refetches the list on navigation
    navigate('/data-sets');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Spinner />
        <span className="ml-2">Loading data set...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert>
        <AlertDescription>Error: {error}</AlertDescription>
      </Alert>
    );
  }

  if (!dataSet) {
    return (
      <Alert>
        <AlertDescription>Data set not found</AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      <DataSetForm
        initialData={dataSet}
        onSubmit={handleSubmit}
        submitButtonText="Update"
        disabledFields={['embeddingProvider', 'embeddingModel', 'embeddingVectorSize']}
        readOnly={!canChangeDataSets}
      />
      {canDeleteDataSets &&
        <div className="mt-8 border-t pt-6">
          <h3 className="text-sm font-semibold text-destructive mb-4">Danger Zone</h3>
          <Button variant="destructive" onClick={() => setDeleteModalOpen(true)}>Delete Data Set</Button>
        </div>
      }
      <ConfirmDialog
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        title="Delete Data Set"
        description={
          <>
            <p>
              This will also permanently delete all entities, sources, agents, conversations, and integrations
              associated with this data set.
            </p>
            <p>This action cannot be undone.</p>
          </>
        }
        confirmText={dataSet.name}
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        errorFallback="Failed to delete data set. Please try again."
        onConfirm={deleteDataSet}
      />
    </>
  );
} 
