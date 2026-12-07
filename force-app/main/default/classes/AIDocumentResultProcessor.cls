public without sharing class AIDocumentResultProcessor {

    public class InputWrapper {

        @InvocableVariable(required=true)
        public Id contactId;

        @InvocableVariable(required=true)
        public Id documentId;

        @InvocableVariable(required=true)
        public String promptResponse;
    }

    @InvocableMethod(label='Process AI Document Result')
    public static void processResult(List<InputWrapper> inputs) {

        List<Contact> contactsToUpdate = new List<Contact>();
        List<Document__c> documentsToUpdate = new List<Document__c>();

        for (InputWrapper input : inputs) {

            if (input.contactId == null ||
                input.documentId == null ||
                String.isBlank(input.promptResponse)) {
                continue;
            }

            try {

                String cleanJson = input.promptResponse
                    .replace('\u00A0', ' ')
                    .trim();

                Map<String, Object> result =
                    (Map<String, Object>) JSON.deserializeUntyped(cleanJson);

                String documentType =
                    (String) result.get('documentType');

                Contact contactRec = new Contact(
                    Id = input.contactId
                );

                Document__c documentRec = new Document__c(
                    Id = input.documentId
                );

                /*
                 * PERSON DETAILS
                 */
                Map<String, Object> person =
                    (Map<String, Object>) result.get('person');

                if (person != null) {

                    // Birthdate
                    String dobStr =
                        (String) person.get('dateOfBirth');

                    if (!String.isBlank(dobStr)) {
                        contactRec.Birthdate = Date.valueOf(dobStr);
                    }

                    // Gender
                    String gender =
                        (String) person.get('gender');

                    if (!String.isBlank(gender)) {

                        if (gender == 'M') {
                            contactRec.GenderIdentity = 'Male';
                        }
                        else if (gender == 'F') {
                            contactRec.GenderIdentity = 'Female';
                        }
                        else {
                            contactRec.GenderIdentity = gender;
                        }
                    }
                     // Nationality
                    String nationality =
                        (String) person.get('nationality');
    
                    if (!String.isBlank(nationality)) { 
                    contactRec.Nationality__c = nationality;
                    }
                    
                }

                /*
                 * DOCUMENT DETAILS
                 */
                Map<String, Object> document =
                    (Map<String, Object>) result.get('document');

                if (document != null) {

                    documentRec.Required_Document__c = true;

                      // Issue Date
                    String issueDateStr =
                        (String) document.get('issueDate');
 
                    if (!String.isBlank(issueDateStr)) {
 
                        Date issueDate =
                            Date.valueOf(issueDateStr);
                        contactRec.ID_Issue_Date__c = issueDate;
                    }

                    // Expiry Date
                    String expiryDateStr =
                        (String) document.get('expiryDate');

                    if (!String.isBlank(expiryDateStr)) {

                        Date expiryDate =
                            Date.valueOf(expiryDateStr);

                        contactRec.ID_Expiry_Date__c = expiryDate;
                        documentRec.Expiry_Date__c = expiryDate;
                    }
                }

                /*
                 * PASSPORT
                 */
                if ('Passport'.equalsIgnoreCase(documentType)) {

                    contactRec.ID_Type__c = 'Passport';

                    if (document != null) {

                        String passportNumber =
                            (String) document.get('documentNumber');

                        if (!String.isBlank(passportNumber)) {
                            contactRec.Passport_Number__c =
                                passportNumber;
                        }
                    }
                }

                /*
                 * VISA
                 */
                else if ('Visa'.equalsIgnoreCase(documentType)) {

                    contactRec.ID_Type__c = 'Passport';

                    Map<String, Object> documentSpecificFields =
                        (Map<String, Object>) result.get('documentSpecificFields');

                    if (documentSpecificFields != null) {

                        String passportNumber =
                            (String) documentSpecificFields.get('passportNumber');

                        if (!String.isBlank(passportNumber)) {
                            contactRec.Passport_Number__c =
                                passportNumber;
                        }
                    }
                }

                contactsToUpdate.add(contactRec);
                documentsToUpdate.add(documentRec);

            } catch (Exception e) {

                System.debug(
                    LoggingLevel.ERROR,
                    'Error processing AI document response for Contact Id '
                    + input.contactId +
                    ': ' +
                    e.getMessage()
                );
            }
        }

        if (!contactsToUpdate.isEmpty()) {
            update contactsToUpdate;
        }

        if (!documentsToUpdate.isEmpty()) {
            update documentsToUpdate;
        }
    }
}