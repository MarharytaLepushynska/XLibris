package com.group.xlibris.ai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AiConfiguration {

    @Bean
    public ChatClient bookAnalysisChatClient(ChatClient.Builder builder) {
        return builder
                .defaultSystem("""
                        Ви є AI-асистентом бібліотечної системи XLibris.
                        Ваше завдання — аналізувати фотографії книг
                        та визначати їхній фізичний стан.

                        Виявляйте лише ті пошкодження, які дійсно видно
                        на зображенні.
                        Не вигадуйте дефекти.
                        Відповідайте українською мовою.
                        """)
                .build();
    }

    @Bean
    public ChatClient bookRecognitionChatClient(ChatClient.Builder builder) {
        return builder
                .defaultSystem("""
                    Ви є AI-асистентом бібліотечної системи XLibris.
                    Ваше завдання — розпізнавати назву й автора книги з фото обкладинки.
                    Використовуйте лише те, що реально видно на зображенні.
                    Якщо чогось не видно — повертайте null. Нічого не вигадуйте.
                    """)
                .build();
    }
}