/**
 * @module            : Real_Estate_Module
 * @description       : LWC component used to attach document to document record
 * @namespace         :
 * @author            : SREERAM.R
 * @group             : Document Checklist
 * @last modified on  : 01-06-2026
 * @last modified by  : JOUHAR C
 **/
import { LightningElement, api, wire , track } from "lwc";

//Salesforce functions
import { updateRecord } from "lightning/uiRecordApi";
import { refreshApex } from "@salesforce/apex";
import { ShowToastEvent } from "lightning/platformShowToastEvent";

//Apex class
import documentChecklist from "@salesforce/apex/DocumentRecordCollection.requiredDocuments";
import allRequiredDocsUploaded from "@salesforce/apex/DocumentRecordCollection.allRequiredDocsUploaded";

//Salesforce object schema api names
import ID_FIELD from "@salesforce/schema/Document__c.Id";
import DOCUMENT_NAME_FIELD from "@salesforce/schema/Document__c.Name__c";
import DOCUMENT_STATUS_FIELD from "@salesforce/schema/Document__c.Status__c";
import EXPIRY_DATE_FIELD from "@salesforce/schema/Document__c.Expiry_Date__c";
import DOCUMENT_LINK_FIELD from "@salesforce/schema/Document__c.Document_URL__c";
import INCOMPLETE_REASON from "@salesforce/schema/Document__c.Incomplete_Reason__c";
import DOCUMENT_VALIDITY_FIELD from "@salesforce/schema/Document__c.Document_Validity__c";

//Table columns
const colums = [
  { label: 'ID',fieldName: 'linkName',initialWidth: 80,type: 'url',
                  typeAttributes: {
                      label: { fieldName: 'Name' },
                      target: '_self'
                  }
  },
  {
    label: "Name",
    fieldName: DOCUMENT_NAME_FIELD.fieldApiName,
    type: "text",
    initialWidth: 100
  },
  {
    label: "Expiry Date",
    fieldName: EXPIRY_DATE_FIELD.fieldApiName,
    editable: "true",
    type: "date-local",
    initialWidth: 120,
    cellAttributes: {
      class: { fieldName: "expiryDateCellClass" },
      iconName: { fieldName: "expiryDateWarningIcon" },
      iconPosition: "left",
      iconLabel: { fieldName: "expiryDateWarningLabel" }
    }
  },
  {
    label: "Document Validity",
    fieldName: DOCUMENT_VALIDITY_FIELD.fieldApiName,
    type: "text",
    initialWidth: 120
  },
  {
    label: "Status",
    fieldName: DOCUMENT_STATUS_FIELD.fieldApiName,
    type: "text",
    initialWidth: 150
  },
  {
    label: "Document upload",
    type: "fileUpload",
    fieldName: "Id",
    typeAttributes: { acceptedFileFormats: ".doc,.docx,.gif,.xls,.xlsx,.msg,.xml,.jpg,.jpeg,.pdf,.png,.csv,.txt" },
    initialWidth: 200
  },
  // {
  //   label: "Link",fieldName: DOCUMENT_LINK_FIELD.fieldApiName,initialWidth: 100,type: 'url'
  // },
  {
    label: "URL",
    type: 'button-icon',
    typeAttributes: {
    iconName: 'utility:link',
    alternativeText: 'link',
    title: 'link',
    variant: 'border-filled',
    name: 'Redirect'
    }
  },
  // {
  //   label: "Digital Sign",fieldName: DIGITAL_SIGN.fieldApiName,initialWidth: 100,type: 'checkbox'
  // },
  // {
  //   label: "Signature Status",fieldName: SIGNATURESTATUS.fieldApiName,initialWidth: 100,type: 'text'
  // },
  {
    label: "",
    type: 'button',
    typeAttributes: {
      label: 'Validate',
      name: 'update_status_validated',
      variant: 'brand',
    },
    initialWidth: 150,
  },
  {
    label: "",
    type: 'button',
    typeAttributes: {
    label: 'Incomplete',
    name: 'update_status_incomplete', 
    variant: 'brand',
  },
    initialWidth: 150
  }
];

export default class DocumentChecklist extends LightningElement {
  @api recordId;
  @api objectApiName;
  @track isModalOpen = false;
  @track DocumentId;
  @track Docs = [];
  draftValues = [];
  isUpdatingValidity = false;
  wiredDocs;

  col = colums;

  
  @wire(documentChecklist, { recordId: "$recordId" })
  wiredDoc(result) {
    this.wiredDocs = result;

    if (result.data) {
      this.Docs = result.data.map((doc) => {
        const expiryDate = doc[EXPIRY_DATE_FIELD.fieldApiName];

        const showWarning =
            doc.Document_Master__r
                ?.Validate_expiry_date__c === true &&
            !expiryDate;

        return {
            ...doc,
            linkName: `/lightning/r/${doc.Id}/view`,
            expiryDateCellClass: showWarning
                ? "slds-text-color_error"
                : "",
            expiryDateWarningIcon: showWarning
                ? "utility:warning"
                : "",
            expiryDateWarningLabel: showWarning
                ? "Expiry date is required"
                : ""
        };
      });

      this.updateAllDocsUploaded();

      this.updateDocumentValidityStatuses(result.data);

    } else if (result.error) {
        console.error(
            "Error fetching data:",
            result.error
        );
    }
  }


  handleRowAction(event) {
    const actionName = event.detail.action.name;
    const row = event.detail.row;
    

    if (actionName === "Redirect") {
      const documentLink = row[DOCUMENT_LINK_FIELD.fieldApiName];
      if (documentLink) {
        window.open(documentLink, "_blank");
      } else {
        this.showToast("No Document Link", "Please provide a valid link.", "error");
      }
    } else if (actionName === "update_status_incomplete") {
      if(row.Status__c === 'Document Not Uploaded') {
        this.showToast("Error", "Please upload the document before updating the status.", "error");
        return;
      }
      this.DocumentId = row.Id;
      this.isModalOpen = true;
    } else if (actionName === "update_status_validated") {
      this.updateDocumentStatus(row.Id, "Validated", row.Status__c);
    }
  }

  handleSubmit(event) {
    //event.preventDefault();
    this.updateDocumentStatus(this.DocumentId, "Incomplete");
    // const formFields = event.detail.fields;
    // updateRecord({ fields: formFields })
    //   .then(() => {
    //     this.updateDocumentStatus(this.DocumentId, "Incomplete");
        // this.isModalOpen = false;
      //})
      // .catch((error) => {
      //   this.showToast("Error", "Error submitting reason.", "error");
      //   console.error(error);
      // });
  }

  updateDocumentStatus(recordId, status, currentStatus) {
    const fields = {};
    fields[ID_FIELD.fieldApiName] = recordId;

    if(currentStatus !== 'Document Uploaded') {
      this.showToast("Error", "Please upload the document before updating the status.", "error");
      return;
    }

    fields[DOCUMENT_STATUS_FIELD.fieldApiName] = status;

    updateRecord({ fields })
      .then(() => {
        this.showToast("Success", `Status updated to ${status}`, "success");
        this.refreshHandler();
      })
      .catch((error) => {
        this.showToast("Error", "Error updating status.", "error");
        console.error(error, null, 2);
        console.log(
          error.body?.output?.fieldErrors
        );
        
      });
      this.isModalOpen = false;
  }

  refreshHandler() {
    return refreshApex(this.wiredDocs);
  }

  showToast(title, message, variant) {
    this.dispatchEvent(
      new ShowToastEvent({
        title,
        message,
        variant
      })
    );
  }

  closeModal() {
    this.isModalOpen = false;
  }

  async saveupdate(event) {
    const records = event.detail.draftValues;

    const recordInputs = records.map(draft => ({
        fields: {
            [ID_FIELD.fieldApiName]: draft.Id,
            [EXPIRY_DATE_FIELD.fieldApiName]:
                draft[EXPIRY_DATE_FIELD.fieldApiName]
        }
    }));

    try {
        await Promise.all(
            recordInputs.map(record => updateRecord(record))
        );

        this.showToast(
            "Success",
            "Expiry Date updated successfully",
            "success"
        );

        this.draftValues = [];

        await refreshApex(this.wiredDocs);

    } catch (error) {
        console.error(
            "Save Error:",
            JSON.stringify(error)
        );

        this.showToast(
            "Error",
            error?.body?.message || "Error updating Expiry Date",
            "error"
        );
    }
  }

  async updateAllDocsUploaded() {
    if(this.objectApiName !== 'Lead') {
      return;
    }
    const allDocsUploaded = this.Docs.every(doc => doc.Document_Uploaded__c === true);
    console.log("All required documents uploaded:", allDocsUploaded);
    if (allDocsUploaded) {
      try {
        await allRequiredDocsUploaded({ LeadId: this.recordId });
      } catch (error) {
        console.error("Error updating all required docs uploaded:", error);
      }
    }
  }

  async updateDocumentValidityStatuses(docs) {
    console.log("Handler started");
    console.log("Docs received:", JSON.stringify(docs));

    if (this.isUpdatingValidity) {
        console.log("Skipped: update already in progress");
        return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const updates = docs.map((doc) => {
      console.log("Processing record:", doc.Id);

      console.log("Expiry field import:", EXPIRY_DATE_FIELD);
      console.log("Before reading expiry date");

      const expiryDate = doc[EXPIRY_DATE_FIELD.fieldApiName];

      console.log("Expiry date:", expiryDate);
      console.log("Before reading validity field");

      try { 
        console.log("Validity field import:", DOCUMENT_VALIDITY_FIELD);
      } catch (error) {
        console.error("Error importing validity field:", error);
      }
      

      const currentValidity =
          doc[DOCUMENT_VALIDITY_FIELD.fieldApiName];

      console.log("Current validity:", currentValidity);

        let documentValidity = "Expiry Date Not Entered";

        if (expiryDate) {
            const expiry = new Date(`${expiryDate}T00:00:00`);
            documentValidity =
                expiry < today ? "Expired" : "Active";
        }

        console.log("Calculated validity:", documentValidity);

        if (currentValidity === documentValidity) {
            console.log("No change for:", doc.Id);
            return null;
        }

        const fields = {};
        fields[ID_FIELD.fieldApiName] = doc.Id;
        fields[DOCUMENT_VALIDITY_FIELD.fieldApiName] =
            documentValidity;

        return { fields };
    }).filter((update) => update !== null);

    console.log("Updates prepared:", updates);

    if (updates.length === 0) {
        console.log("No document validity updates needed.");
        return;
    }
    this.isUpdatingValidity = true;
    try {
      console.log("Updating Validity for:", updates);
      await Promise.all(
        updates.map((update) => updateRecord(update))
      );

      await refreshApex(this.wiredDocs);
    } catch (error) {
        console.error(
            "Error updating document validity:",
            error
        );

        this.dispatchEvent(
            new ShowToastEvent({
                title: "Error",
                message:
                    "Unable to update document validity status.",
                variant: "error"
            })
        );
    } finally {
      this.isUpdatingValidity = false;
    }
  }
}