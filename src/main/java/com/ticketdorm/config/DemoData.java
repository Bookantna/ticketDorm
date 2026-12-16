package com.ticketdorm.config;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.ticketdorm.config.MetaController.DemoAccount;
import com.ticketdorm.room.Membership;
import com.ticketdorm.room.MembershipRepository;
import com.ticketdorm.room.Room;
import com.ticketdorm.room.RoomRepository;
import com.ticketdorm.ticket.Category;
import com.ticketdorm.ticket.Comment;
import com.ticketdorm.ticket.CommentRepository;
import com.ticketdorm.ticket.EventType;
import com.ticketdorm.ticket.Priority;
import com.ticketdorm.ticket.Ticket;
import com.ticketdorm.ticket.TicketEvent;
import com.ticketdorm.ticket.TicketEventRepository;
import com.ticketdorm.ticket.TicketRepository;
import com.ticketdorm.ticket.TicketStatus;
import com.ticketdorm.user.Role;
import com.ticketdorm.user.User;
import com.ticketdorm.user.UserRepository;

/**
 * Seeds a believable dorm so the product can be explored immediately. Enabled with {@code app.seed.demo=true}
 * (the default outside the {@code prod} profile) and only when the database is empty.
 */
@Component
@ConditionalOnProperty(name = "app.seed.demo", havingValue = "true")
public class DemoData implements ApplicationRunner {

    public static final String PASSWORD = "dorm1234";

    public static final List<DemoAccount> ACCOUNTS = List.of(
            new DemoAccount("maya", PASSWORD, "RESIDENT", "Maya Chen", "Resident · Room 204"),
            new DemoAccount("kai", PASSWORD, "TECHNICIAN", "Kai Ramos", "Technician"),
            new DemoAccount("noor", PASSWORD, "STAFF", "Noor Haddad", "Dorm office"));

    /** Fixed invite codes keep the demo and the end-to-end tests reproducible. */
    public static final Map<String, String> INVITE_CODES = Map.ofEntries(
            Map.entry("101", "DEMO0101"), Map.entry("102", "DEMO0102"), Map.entry("103", "DEMO0103"),
            Map.entry("104", "DEMO0104"), Map.entry("201", "DEMO0201"), Map.entry("202", "DEMO0202"),
            Map.entry("203", "DEMO0203"), Map.entry("204", "DEMO0204"), Map.entry("301", "DEMO0301"),
            Map.entry("302", "DEMO0302"), Map.entry("303", "DEMO0303"), Map.entry("304", "DEMO0304"));

    private static final Logger log = LoggerFactory.getLogger(DemoData.class);

    private final UserRepository users;
    private final RoomRepository rooms;
    private final MembershipRepository memberships;
    private final TicketRepository tickets;
    private final CommentRepository comments;
    private final TicketEventRepository events;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public DemoData(UserRepository users, RoomRepository rooms, MembershipRepository memberships,
            TicketRepository tickets, CommentRepository comments, TicketEventRepository events,
            PasswordEncoder passwordEncoder, Clock clock) {
        this.users = users;
        this.rooms = rooms;
        this.memberships = memberships;
        this.tickets = tickets;
        this.comments = comments;
        this.events = events;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.count() > 0) {
            return;
        }
        Instant now = clock.instant();
        String hash = passwordEncoder.encode(PASSWORD);

        Map<String, Room> roomByNumber = new HashMap<>();
        String[][] roomSpecs = {
                {"101", "Ground floor", "Single · garden side"}, {"102", "Ground floor", "Double · accessible"},
                {"103", "Ground floor", "Single · near laundry"}, {"104", "Ground floor", "Double · courtyard"},
                {"201", "Second floor", "Single · north light"}, {"202", "Second floor", "Double · balcony"},
                {"203", "Second floor", "Single"}, {"204", "Second floor", "Double · corner, two windows"},
                {"301", "Third floor", "Studio · kitchenette"}, {"302", "Third floor", "Double"},
                {"303", "Third floor", "Single · skylight"}, {"304", "Third floor", "Double · lounge side"}};
        for (String[] spec : roomSpecs) {
            Room room = rooms.save(new Room(spec[0], spec[1], spec[2], INVITE_CODES.get(spec[0]),
                    now.minus(Duration.ofDays(120))));
            roomByNumber.put(spec[0], room);
        }

        User noor = user("noor", "noor@ticketdorm.app", "Noor Haddad", Role.STAFF, hash, now);
        User kai = user("kai", "kai@ticketdorm.app", "Kai Ramos", Role.TECHNICIAN, hash, now);
        User somchai = user("somchai", "somchai@ticketdorm.app", "Somchai Wong", Role.TECHNICIAN, hash, now);
        User maya = user("maya", "maya@ticketdorm.app", "Maya Chen", Role.RESIDENT, hash, now);
        User leo = user("leo", "leo@ticketdorm.app", "Leo Fischer", Role.RESIDENT, hash, now);
        User priya = user("priya", "priya@ticketdorm.app", "Priya Nair", Role.RESIDENT, hash, now);
        User tomas = user("tomas", "tomas@ticketdorm.app", "Tomás Silva", Role.RESIDENT, hash, now);

        join(maya, roomByNumber.get("204"), now);
        join(leo, roomByNumber.get("204"), now);
        join(priya, roomByNumber.get("303"), now);
        join(tomas, roomByNumber.get("102"), now);

        // A few weeks of history, oldest first.
        Ticket t;
        t = ticket("Shower drains painfully slowly", "Water pools to the ankles within a minute. Tried a plunger, no luck.",
                Category.PLUMBING, Priority.NORMAL, "204", maya, now, 19, roomByNumber);
        work(t, kai, now, 18, 17, "Cleared a hair clog deep in the trap and replaced the strainer. Should be quick now.");

        t = ticket("Radiator clanks all night", "Loud metallic banging from the radiator between 2 and 5am.",
                Category.HEATING_COOLING, Priority.HIGH, "303", priya, now, 16, roomByNumber);
        work(t, somchai, now, 15, 13, "Bled the radiator and re-seated the valve. Air was trapped in the line.");

        t = ticket("Desk drawer came off its rails", "Left drawer of the desk is off the runner and won't close.",
                Category.FURNITURE, Priority.LOW, "102", tomas, now, 14, roomByNumber);
        work(t, kai, now, 12, 11, "Replaced both runners.");

        t = ticket("Wi-Fi drops every evening", "Connection drops between 8 and 11pm. Speed tests show 0.3 Mbps.",
                Category.INTERNET, Priority.HIGH, "204", leo, now, 11, roomByNumber);
        work(t, somchai, now, 10, 8, "Access point on floor 2 was overloaded. Added a second AP in the hallway.");

        t = ticket("Hallway light flickering outside 303", "Strobe-like flicker, gives me a headache walking past.",
                Category.ELECTRICAL, Priority.NORMAL, "303", priya, now, 9, roomByNumber);
        work(t, kai, now, 8, 6, "Swapped the ballast and tube.");

        t = ticket("Fridge is warm", "Mini fridge stopped cooling overnight. Milk went off.",
                Category.APPLIANCE, Priority.HIGH, "102", tomas, now, 6, roomByNumber);
        start(t, kai, now, 5);
        comment(t, kai, "Compressor runs but no cooling. Ordered a replacement thermostat, arriving Thursday.", now, 5);
        comment(t, tomas, "Thanks! Borrowing space in the common kitchen meanwhile.", now, 4);

        t = ticket("Window won't lock", "The latch on the left window doesn't catch, so it can't be locked.",
                Category.SECURITY, Priority.URGENT, "204", maya, now, 3, roomByNumber);
        start(t, somchai, now, 2);
        comment(t, somchai, "Temporary lock fitted. Proper latch replacement scheduled.", now, 2);

        t = ticket("Ants near the kitchenette", "A trail of small ants along the counter, mostly in the morning.",
                Category.PEST, Priority.NORMAL, "301", noor, now, 2, roomByNumber);

        t = ticket("Bathroom fan is silent", "Extractor fan doesn't turn on at all. Mirror stays foggy for an hour.",
                Category.ELECTRICAL, Priority.NORMAL, "204", leo, now, 1, roomByNumber);
        comment(t, maya, "Same here, it stopped working on Sunday.", now, 1);

        t = ticket("Dripping kitchen tap", "Constant drip from the cold tap even when fully closed.",
                Category.PLUMBING, Priority.LOW, "303", priya, now, 1, roomByNumber);

        t = ticket("Carpet stain by the door", "Someone spilled coffee at move-in. Could it get a deep clean?",
                Category.CLEANING, Priority.LOW, "102", tomas, now, 0, roomByNumber);
        cancel(t, tomas, now, 0);

        log.info("Demo data ready. Sign in as maya / kai / noor with password '{}'.", PASSWORD);
    }

    private User user(String username, String email, String name, Role role, String hash, Instant now) {
        return users.save(new User(username, email, name, hash, role, now.minus(Duration.ofDays(90))));
    }

    private void join(User user, Room room, Instant now) {
        memberships.save(new Membership(user, room, now.minus(Duration.ofDays(60))));
    }

    private Ticket ticket(String title, String description, Category category, Priority priority, String room,
            User reporter, Instant now, int daysAgo, Map<String, Room> rooms) {
        Instant at = now.minus(Duration.ofDays(daysAgo)).minus(Duration.ofHours(3));
        Ticket t = tickets.save(new Ticket(title, description, category, priority, rooms.get(room), reporter, at));
        events.save(new TicketEvent(t, reporter, EventType.CREATED, null, TicketStatus.OPEN.name(), at));
        return t;
    }

    private void start(Ticket t, User tech, Instant now, int daysAgo) {
        Instant at = now.minus(Duration.ofDays(daysAgo)).minus(Duration.ofHours(1));
        t.setAssignee(tech);
        t.setStatus(TicketStatus.IN_PROGRESS);
        t.touch(at);
        events.save(new TicketEvent(t, tech, EventType.ASSIGNED, null, tech.getDisplayName(), at));
        events.save(new TicketEvent(t, tech, EventType.STATUS_CHANGED, "OPEN", "IN_PROGRESS", at));
    }

    private void work(Ticket t, User tech, Instant now, int startedDaysAgo, int resolvedDaysAgo, String note) {
        start(t, tech, now, startedDaysAgo);
        Instant at = now.minus(Duration.ofDays(resolvedDaysAgo));
        t.setStatus(TicketStatus.RESOLVED);
        t.setResolvedAt(at);
        t.touch(at);
        events.save(new TicketEvent(t, tech, EventType.STATUS_CHANGED, "IN_PROGRESS", "RESOLVED", at));
        comments.save(new Comment(t, tech, note, at));
    }

    private void cancel(Ticket t, User by, Instant now, int daysAgo) {
        Instant at = now.minus(Duration.ofDays(daysAgo)).minus(Duration.ofHours(1));
        t.setStatus(TicketStatus.CANCELLED);
        t.touch(at);
        events.save(new TicketEvent(t, by, EventType.STATUS_CHANGED, "OPEN", "CANCELLED", at));
    }

    private void comment(Ticket t, User author, String body, Instant now, int daysAgo) {
        comments.save(new Comment(t, author, body, now.minus(Duration.ofDays(daysAgo))));
    }
}
