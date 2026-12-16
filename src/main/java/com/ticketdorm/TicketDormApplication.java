package com.ticketdorm;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class TicketDormApplication {

    public static void main(String[] args) {
        SpringApplication.run(TicketDormApplication.class, args);
    }
}
