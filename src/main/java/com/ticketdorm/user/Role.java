package com.ticketdorm.user;

public enum Role {
    /** Lives in one or more rooms and reports issues. */
    RESIDENT,
    /** Picks up and fixes issues. */
    TECHNICIAN,
    /** Runs the building: rooms, people and triage. */
    STAFF;

    public String authority() {
        return "ROLE_" + name();
    }
}
